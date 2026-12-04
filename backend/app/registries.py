from datetime import datetime
from typing import Protocol
from urllib.parse import quote, urlsplit, urlunsplit

from packaging.version import InvalidVersion, Version

from .models import Dependency, Ecosystem, RegistryResult
from .parsers import canonical_name
from .upstream import JsonResult, SafeHTTP


def public_url(value: object) -> str | None:
    if not isinstance(value, str) or len(value) > 2048:
        return None
    try:
        parsed = urlsplit(value)
        if parsed.scheme not in {"https", "http"} or not parsed.hostname or parsed.username or parsed.password:
            return None
        # Metadata links are displayed, never followed. Strip query/fragment tokens.
        return urlunsplit((parsed.scheme, parsed.netloc, parsed.path, "", ""))
    except ValueError:
        return None


def parse_timestamp(value: object) -> str | None:
    if not isinstance(value, str):
        return None
    try:
        parsed = datetime.fromisoformat(value)
        if parsed.tzinfo is None:
            return None
        return parsed.isoformat()
    except ValueError:
        return None


class Registry(Protocol):
    async def verify(self, dependency: Dependency) -> RegistryResult: ...


class RegistryClient:
    def __init__(self, http: SafeHTTP, ecosystem: Ecosystem):
        self.http = http
        self.ecosystem = ecosystem

    def endpoint(self, name: str) -> str:
        encoded = quote(name, safe="")
        return (f"https://pypi.org/pypi/{encoded}/json" if self.ecosystem == Ecosystem.pypi
                else f"https://registry.npmjs.org/{encoded}")

    def valid_document(self, result: JsonResult, name: str) -> bool:
        if not result.ok:
            return False
        doc = result.data
        if self.ecosystem == Ecosystem.pypi:
            return (isinstance(doc.get("info"), dict) and isinstance(doc.get("releases"), dict)
                    and canonical_name(self.ecosystem, str(doc["info"].get("name", ""))) == name)
        return isinstance(doc.get("versions"), dict) and doc.get("name") == name

    async def verify(self, dependency: Dependency) -> RegistryResult:
        if dependency.reference_kind in {"local", "unsupported", "invalid"}:
            return RegistryResult(state="invalid" if dependency.reference_kind == "invalid" else "unsupported",
                                  version_state="not_checked", error=dependency.diagnostic)
        url = self.endpoint(dependency.name)
        response = await self.http.json("GET", url)
        evidence = [response.evidence]
        if self.ecosystem == Ecosystem.npm and response.error == "response_too_large":
            return await self._npm_bounded_fallback(dependency, response)
        if response.error == "not_found":
            repeat = await self.http.json("GET", url, bypass_cache=True)
            control_name = "pip" if self.ecosystem == Ecosystem.pypi else "react"
            control_url = self.endpoint(control_name) + ("/latest" if self.ecosystem == Ecosystem.npm else "")
            control = await self.http.json("GET", control_url, bypass_cache=True)
            evidence.extend([repeat.evidence, control.evidence])
            valid_control = self.valid_document(control, control_name) if self.ecosystem == Ecosystem.pypi else (
                control.ok and control.data.get("name") == control_name and isinstance(control.data.get("version"), str)
            )
            if repeat.error == "not_found" and valid_control:
                response.evidence.details["absence_confirmation"] = "two package-level 404 responses and a fresh known-existing control"
                return RegistryResult(state="not_found_public", version_state="not_checked", evidence=evidence)
            if self.valid_document(repeat, dependency.name):
                response = repeat
            else:
                return RegistryResult(state="unknown", version_state="unknown", evidence=evidence,
                                      error="absence_not_confirmed")
        if not self.valid_document(response, dependency.name):
            return RegistryResult(state="unknown", version_state="unknown", evidence=evidence,
                                  error=response.error or "invalid_registry_document")
        metadata = self._pypi(response.data, dependency) if self.ecosystem == Ecosystem.pypi else self._npm(response.data, dependency)
        version_state = "unresolved"
        if dependency.exact_version:
            version_state = "exists" if metadata["matched_version"] is not None else "not_found"
        return RegistryResult(state="exists", version_state=version_state, metadata=metadata, evidence=evidence)

    async def _npm_bounded_fallback(self, dependency: Dependency, full: JsonResult) -> RegistryResult:
        """Large packuments are common (e.g. React). Retain the cap, use small
        version endpoints for facts, and leave unavailable history explicitly null.
        """
        suffix = quote(dependency.exact_version or "latest", safe="")
        small = await self.http.json("GET", self.endpoint(dependency.name) + "/" + suffix)
        evidence = [full.evidence, small.evidence]
        missing_version = False
        if small.error == "not_found" and dependency.exact_version:
            missing_version = True
            small = await self.http.json("GET", self.endpoint(dependency.name) + "/latest")
            evidence.append(small.evidence)
        if (not small.ok or small.data.get("name") != dependency.name
                or not isinstance(small.data.get("version"), str)):
            return RegistryResult(state="unknown", version_state="unknown", evidence=evidence,
                                  error=small.error or "invalid_registry_document")
        doc = small.data
        version = doc["version"]
        if dependency.exact_version and not missing_version and version != dependency.exact_version:
            return RegistryResult(state="unknown", version_state="unknown", evidence=evidence, error="version_response_mismatch")
        repo = doc.get("repository")
        repo = repo.get("url") if isinstance(repo, dict) else repo
        matched = dependency.exact_version if dependency.exact_version and not missing_version else None
        return RegistryResult(
            state="exists", version_state="not_found" if missing_version else "exists" if matched else "unresolved",
            evidence=evidence, metadata={
                "name": doc["name"], "matched_version": matched,
                "latest_version": version if not dependency.exact_version or missing_version else None,
                "available_versions": [version], "versions_truncated": True, "version_count": None,
                "first_release_at": None, "description": str(doc.get("description", ""))[:5000],
                "repository_url": public_url(repo),
                "deprecated": str(doc["deprecated"])[:2000] if doc.get("deprecated") else None,
                "deprecation_scope": "assessed_version" if matched else "latest_metadata_only",
                "metadata_incomplete": True,
                "metadata_limitations": "Full package document exceeded the response cap. Only a version endpoint was read; release history and age are unavailable.",
            },
        )

    def _npm(self, doc: dict, dependency: Dependency) -> dict:
        versions = doc["versions"]
        latest = doc.get("dist-tags", {}).get("latest") if isinstance(doc.get("dist-tags"), dict) else None
        match = dependency.exact_version if dependency.exact_version in versions else None
        selected = versions.get(match or latest, {})
        if not isinstance(selected, dict):
            selected = {}
        times = doc.get("time", {})
        if not isinstance(times, dict):
            times = {}
        repo = selected.get("repository", doc.get("repository"))
        repo = repo.get("url") if isinstance(repo, dict) else repo
        return {
            "name": doc["name"], "latest_version": latest, "matched_version": match,
            "available_versions": list(versions)[:1000], "versions_truncated": len(versions) > 1000,
            "version_count": len(versions), "description": str(doc.get("description", ""))[:5000],
            "first_release_at": parse_timestamp(times.get("created")),
            "last_modified_at": parse_timestamp(times.get("modified")),
            "selected_version_published_at": parse_timestamp(times.get(match)) if match else None,
            "deprecated": str(selected["deprecated"])[:2000] if selected.get("deprecated") else None,
            "deprecation_scope": "assessed_version" if match else "latest_metadata_only",
            "repository_url": public_url(repo),
        }

    def _pypi(self, doc: dict, dependency: Dependency) -> dict:
        releases = doc["releases"]
        info = doc["info"]
        matched = None
        if dependency.exact_version:
            for version in releases:
                try:
                    if Version(version) == Version(dependency.exact_version):
                        matched = version
                        break
                except InvalidVersion:
                    continue
        timestamps = []
        for files in releases.values():
            if isinstance(files, list):
                for file in files:
                    if isinstance(file, dict):
                        stamp = parse_timestamp(file.get("upload_time_iso_8601"))
                        if stamp:
                            timestamps.append(stamp)
        selected = releases.get(matched, []) if matched else []
        urls = info.get("project_urls") or {}
        repo = None
        if isinstance(urls, dict):
            for key, value in urls.items():
                if str(key).lower() in {"source", "source code", "repository", "code", "github"}:
                    repo = public_url(value)
                    break
        return {
            "name": info["name"], "latest_version": info.get("version"), "matched_version": matched,
            "available_versions": list(releases)[:1000], "versions_truncated": len(releases) > 1000,
            "version_count": len(releases), "description": str(info.get("summary") or "")[:5000],
            "first_release_at": min(timestamps) if timestamps else None,
            "latest_observed_upload_at": max(timestamps) if timestamps else None,
            "repository_url": repo, "requires_python": info.get("requires_python"),
            "selected_version_has_files": bool(selected) if matched else None,
            "selected_version_yanked": any(bool(f.get("yanked")) for f in selected if isinstance(f, dict)) if matched else None,
            "timestamp_limitations": "Earliest surviving file upload is a lower-confidence proxy for project age; deleted releases are unavailable.",
        }
