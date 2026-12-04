"""Public GitHub REST snapshots, pinned by commit and blob SHA; no clone/raw URL fetching."""

import asyncio
import base64
import hashlib
import json
import re
from pathlib import PurePosixPath
from time import perf_counter
from urllib.parse import quote, urlsplit

import httpx

from ..errors import InputError
from ..models import Evidence
from ..operations.metrics import EXTERNAL, EXTERNAL_ERRORS, SERVICE
from ..upstream import JsonResult
from .safety import allowed, path_name


def repository_identity(url):
    p = urlsplit(url)
    match = re.fullmatch(
        r"/([A-Za-z0-9][A-Za-z0-9-]{0,38})/([A-Za-z0-9_.-]{1,100})/?", p.path
    )
    if (
        p.scheme != "https"
        or p.netloc != "github.com"
        or p.query
        or p.fragment
        or not match
    ):
        raise InputError(
            "Use a public https://github.com/owner/repository URL; choose the ref separately.",
            code="invalid_repository",
        )
    owner, repo = match.groups()
    repo = repo.removesuffix(".git")
    if repo in {".", ".."} or not repo:
        raise InputError("Invalid repository name.", code="invalid_repository")
    return owner, repo


async def snapshot(url, ref, settings, client=None, cache=None):
    owner, repo = repository_identity(url)
    base = f"https://api.github.com/repos/{owner}/{repo}"
    issues = []
    tree_evidence = {}

    async def fetch(c, endpoint, max_bytes=2_097_152, params=None):
        async with c.stream("GET", endpoint, params=params) as response:
            if response.status_code in {403, 429}:
                raise InputError(
                    "GitHub rate limit or access policy blocked this public scan. Retry after the reset window.",
                    code="github_rate_limit",
                    status=429,
                )
            if response.status_code == 409:
                raise InputError(
                    "Repository has no readable commit; empty repositories cannot be scanned.",
                    code="empty_repository",
                    status=422,
                )
            if response.status_code == 404:
                raise InputError(
                    "Public repository/ref was not found. Private repositories are not accessed.",
                    code="repository_not_found",
                    status=404,
                )
            if response.status_code != 200:
                raise InputError(
                    "GitHub could not provide the requested snapshot.",
                    code="github_unavailable",
                    status=503,
                )
            raw = bytearray()
            async for chunk in response.aiter_bytes():
                raw.extend(chunk)
                if len(raw) > max_bytes:
                    raise InputError(
                        "GitHub metadata exceeds the bounded response budget.",
                        code="github_response_limit",
                        status=413,
                    )
            return json.loads(raw)

    async def get(c, endpoint, max_bytes=2_097_152, params=None):
        # Only immutable public tree metadata. Branch/commit resolution stays fresh;
        # raw source blobs are never written to the shared intelligence cache.
        immutable = endpoint.startswith(base + "/git/trees/")
        key = "github-tree:" + endpoint + json.dumps(params, sort_keys=True)
        if cache and immutable:
            hit = await cache.get(key)
            if hit and hit.ok and hit.evidence.source_url == endpoint:
                tree_evidence.update(hit.evidence.model_dump(mode="json"))
                return hit.data
        started = perf_counter()
        try:
            data = await fetch(c, endpoint, max_bytes, params)
            if cache and immutable:
                raw = json.dumps(data).encode()
                evidence = Evidence(
                    source="GitHub immutable tree metadata",
                    source_url=endpoint,
                    response_sha256=hashlib.sha256(raw).hexdigest(),
                )
                tree_evidence.update(evidence.model_dump(mode="json"))
                await cache.put(
                    key,
                    JsonResult(
                        data,
                        evidence,
                        size=len(raw),
                    ),
                )
            return data
        except InputError as exc:
            EXTERNAL_ERRORS.labels(
                SERVICE,
                "api.github.com",
                "rate_limited" if exc.code == "github_rate_limit" else "http_error",
            ).inc()
            raise
        except httpx.HTTPError:
            EXTERNAL_ERRORS.labels(SERVICE, "api.github.com", "network_error").inc()
            raise
        finally:
            EXTERNAL.labels(SERVICE, "api.github.com").observe(perf_counter() - started)

    async def collect(c):
        metadata = await get(c, base)
        if metadata.get("private"):
            raise InputError(
                "Only public repositories are supported.", code="private_repository"
            )
        branch = ref or metadata.get("default_branch")
        if not branch:
            raise InputError(
                "Repository has no default branch/commit.", code="empty_repository"
            )
        commit = await get(c, base + "/commits/" + quote(branch, safe=""))
        sha = commit.get("sha", "")
        tree_sha = commit.get("commit", {}).get("tree", {}).get("sha", "")
        if not re.fullmatch("[a-f0-9]{40}", sha) or not re.fullmatch(
            "[a-f0-9]{40}", tree_sha
        ):
            raise InputError(
                "Repository commit metadata is incomplete.",
                code="invalid_repository_metadata",
            )
        tree = await get(c, base + "/git/trees/" + tree_sha, params={"recursive": "1"})
        if tree.get("truncated"):
            issues.append("GitHub returned a truncated tree; coverage is partial.")
        files = []
        total = 0
        ignored = 0
        entries = tree.get("tree", [])
        for entry in entries[: settings.project_archive_entries]:
            if entry.get("type") != "blob":
                continue
            path = entry.get("path", "")
            try:
                path = path_name(path)
            except ValueError:
                issues.append("Unsafe repository path skipped.")
                continue
            if len(PurePosixPath(path).parts) > settings.project_directory_depth:
                issues.append("Repository path depth limit reached.")
                continue
            if not allowed(path):
                ignored += 1
                continue
            if entry.get("mode") not in {"100644", "100755"}:
                issues.append("Symlink or special repository entry skipped.")
                continue
            size = entry.get("size", 0)
            if size > settings.project_file_bytes:
                issues.append("Oversized supported file skipped: " + path)
                continue
            if (
                len(files) >= settings.project_max_files
                or total + size > settings.project_uncompressed_bytes
            ):
                issues.append("Configured repository file/byte limit reached.")
                break
            blob_sha = entry.get("sha", "")
            if not re.fullmatch("[a-f0-9]{40}", blob_sha):
                issues.append("Invalid blob identity skipped.")
                continue
            try:
                blob = await get(
                    c,
                    base + "/git/blobs/" + blob_sha,
                    max_bytes=settings.project_file_bytes * 2 + 8192,
                )
                if blob.get("encoding") != "base64":
                    issues.append("Unsupported GitHub blob encoding: " + path)
                    continue
                content = base64.b64decode(
                    blob.get("content", "").replace("\n", ""), validate=True
                )
                if len(content) > settings.project_file_bytes or b"\0" in content:
                    issues.append("Binary/oversized file skipped: " + path)
                    continue
                actual = hashlib.sha1(
                    b"blob " + str(len(content)).encode() + b"\0" + content
                ).hexdigest()
                if actual != blob_sha:
                    issues.append("Blob hash mismatch; file not analyzed.")
                    continue
                files.append(
                    {
                        "path": path,
                        "content": content.decode("utf-8-sig"),
                        "language": "auto",
                    }
                )
                total += len(content)
            except (ValueError, UnicodeError):
                issues.append("Undecodable repository file skipped: " + path)
        if len(entries) > settings.project_archive_entries:
            issues.append("Repository tree entry inspection limit reached.")
        if not files:
            raise InputError(
                "No supported files were available within the public repository scan limits.",
                code="no_supported_files",
            )
        return files, {
            "url": f"https://github.com/{owner}/{repo}",
            "ref": branch,
            "commit": sha,
            "tree_sha": tree_sha,
            "tree_metadata_evidence": tree_evidence or None,
            "public": True,
            "files_fetched": len(files),
            "bytes_fetched": total,
            "tree_entries": len(entries),
            "ignored_files": ignored,
            "partial": bool(issues),
            "limitations": issues,
        }

    try:
        async with asyncio.timeout(60):
            if client is not None:
                return await collect(client)
            async with httpx.AsyncClient(
                timeout=15,
                follow_redirects=False,
                trust_env=False,
                headers={
                    "Accept": "application/vnd.github+json",
                    "X-GitHub-Api-Version": "2022-11-28",
                    "User-Agent": "DepTrust-AI-static-scan/0.8.0",
                },
            ) as owned:
                return await collect(owned)
    except (ValueError, TypeError, KeyError, AttributeError):
        raise InputError(
            "GitHub returned incomplete or malformed metadata.",
            code="invalid_repository_metadata",
            status=503,
        ) from None
    except (httpx.HTTPError, TimeoutError):
        raise InputError(
            "GitHub snapshot exceeded its network/time budget. No arbitrary URL was fetched.",
            code="github_unavailable",
            status=503,
        ) from None
