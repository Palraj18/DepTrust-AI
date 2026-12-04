"""Exact-version OSV lookup with pagination, provenance and alias deduplication."""

import asyncio
from typing import Protocol
from urllib.parse import quote

from .models import Advisory, AdvisoryResult, Dependency
from .parsers import canonical_name
from .registries import public_url
from .upstream import SafeHTTP


class VulnerabilityProvider(Protocol):
    async def query_exact(self, dependency: Dependency) -> AdvisoryResult: ...


def deduplicate_advisories(records: list[Advisory]) -> list[Advisory]:
    # Connected alias components, including transitive overlaps; not just duplicate IDs.
    groups: list[tuple[set[str], Advisory]] = []
    for record in records:
        identities = {record.advisory_id, *record.aliases}
        merged = record.model_copy(deep=True)
        overlaps = [i for i, (ids, _) in enumerate(groups) if ids & identities]
        for i in reversed(overlaps):
            ids, previous = groups.pop(i)
            identities |= ids
            merged.references = sorted(set(merged.references + previous.references))
            merged.fixed_versions = sorted(set(merged.fixed_versions + previous.fixed_versions))
            merged.evidence.extend(previous.evidence)
            merged.affected.extend(a for a in previous.affected if a not in merged.affected)
            merged.severity.extend(s for s in previous.severity if s not in merged.severity)
            if previous.reported_malicious:
                merged.reported_malicious = True
                merged.malicious_evidence = previous.malicious_evidence
        merged.aliases = sorted(identities - {merged.advisory_id})
        groups.append((identities, merged))
    return [record for _, record in groups]


class OSVClient:
    def __init__(self, http: SafeHTTP):
        self.http = http

    async def query_many(self, dependencies: list[Dependency]) -> list[AdvisoryResult]:
        """Full-advisory queries, bounded by the shared transport semaphore.

        querybatch returns only IDs, so full query requests avoid N extra hydration
        round trips for the small, capped manifest workload.
        """
        return await asyncio.gather(*(self.query_exact(d) for d in dependencies))

    async def query_exact(self, dependency: Dependency) -> AdvisoryResult:
        if not dependency.exact_version:
            return AdvisoryResult(state="version_unresolved")
        payload = {"package": {"name": dependency.name, "ecosystem": dependency.ecosystem.value},
                   "version": dependency.exact_version}
        evidence = []
        records = []
        error = None
        seen_tokens = set()
        for _ in range(10):
            response = await self.http.json("POST", "https://api.osv.dev/v1/query", payload=payload)
            evidence.append(response.evidence)
            if not response.ok:
                error = response.error
                break
            raw = response.data.get("vulns", [])
            if not isinstance(raw, list):
                error = "invalid_osv_document"
                break
            for item in raw:
                if not isinstance(item, dict) or not isinstance(item.get("id"), str):
                    error = "invalid_osv_advisory"
                    continue
                if item.get("withdrawn"):
                    continue
                affected = item.get("affected", [])
                if not isinstance(affected, list):
                    error = "invalid_osv_advisory"
                    continue
                matching = []
                for target in affected:
                    if not isinstance(target, dict) or not isinstance(target.get("package"), dict):
                        continue
                    package = target["package"]
                    if (package.get("ecosystem") == dependency.ecosystem.value
                            and canonical_name(dependency.ecosystem, str(package.get("name", ""))) == dependency.name):
                        matching.append(target)
                if not matching:
                    error = "advisory_package_mismatch"
                    continue
                # Preserve affected range evidence; never derive a guessed upgrade version.
                fixed = set()
                malicious_source = None
                cleaned_affected = []
                for target in matching:
                    ranges = target.get("ranges", [])
                    if not isinstance(ranges, list):
                        ranges = []
                    for interval in ranges:
                        if isinstance(interval, dict):
                            for event in interval.get("events", []):
                                if (interval.get("type") in {"SEMVER", "ECOSYSTEM"}
                                        and isinstance(event, dict) and isinstance(event.get("fixed"), str)):
                                    fixed.add(event["fixed"])
                    database_specific = target.get("database_specific", {})
                    source = database_specific.get("source") if isinstance(database_specific, dict) else None
                    if isinstance(source, str) and source.startswith("https://github.com/ossf/malicious-packages/blob/"):
                        malicious_source = source
                    cleaned_affected.append({
                        "package": target["package"], "ranges": ranges,
                        "versions": target.get("versions", []),
                    })
                database_specific = item.get("database_specific", {})
                if (item["id"].startswith("MAL-") and isinstance(database_specific, dict)
                        and isinstance(database_specific.get("malicious-packages-origins"), list)
                        and database_specific["malicious-packages-origins"]):
                    malicious_source = malicious_source or "OSV malicious-packages-origins provenance"
                references = []
                for ref in item.get("references", []) if isinstance(item.get("references", []), list) else []:
                    if isinstance(ref, dict):
                        url = public_url(ref.get("url"))
                        if url:
                            references.append(url)
                            if url.startswith("https://github.com/ossf/malicious-packages/blob/"):
                                malicious_source = url
                severity = []
                for value in item.get("severity", []) if isinstance(item.get("severity", []), list) else []:
                    if isinstance(value, dict) and isinstance(value.get("score"), str):
                        severity.append({"type": str(value.get("type", "unspecified")), "score": value["score"]})
                specific = response.evidence.model_copy(deep=True)
                specific.source_url = "https://osv.dev/vulnerability/" + quote(item["id"], safe="")
                specific.details.update({"advisory_id": item["id"], "queried_version": dependency.exact_version,
                                         "version_matching": "OSV exact-version query; OSV may normalize/fuzz upstream versions"})
                records.append(Advisory(
                    advisory_id=item["id"], aliases=[a for a in item.get("aliases", []) if isinstance(a, str)],
                    summary=str(item.get("summary") or "No summary supplied by advisory source.")[:5000],
                    references=references, affected=cleaned_affected, severity=severity,
                    fixed_versions=sorted(fixed), reported_malicious=malicious_source is not None,
                    malicious_evidence=malicious_source, evidence=[specific],
                ))
            token = response.data.get("next_page_token")
            if not token:
                break
            if not isinstance(token, str) or token in seen_tokens:
                error = "invalid_pagination"
                break
            seen_tokens.add(token)
            payload = {**payload, "page_token": token}
        else:
            error = "pagination_limit"
        records = deduplicate_advisories(records)
        state = "matched" if records else "unknown" if error else "no_known_advisories"
        return AdvisoryResult(state=state, assessed_version=dependency.exact_version, scope="exact_version",
                              advisories=records, evidence=evidence, error=error)
