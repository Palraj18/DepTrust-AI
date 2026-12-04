import asyncio
import json

import httpx
import pytest

from backend.app.config import Settings
from backend.app.upstream import SafeHTTP

from .conftest import advisory, default_handler, scan


def test_fixed_origins_reject_arbitrary_urls():
    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(default_handler)) as client:
            http = SafeHTTP(client, Settings(_env_file=None))
            for url in ["http://pypi.org/x", "https://evil.example/", "https://pypi.org.evil.example/", "https://pypi.org:444/", "https://user:secret@pypi.org/"]:
                with pytest.raises(ValueError):
                    await http.json("GET", url)
    asyncio.run(run())


def test_success_cache_preserves_original_evidence_time(client_factory):
    calls = []
    def handler(request):
        calls.append(str(request.url))
        return default_handler(request)
    client = client_factory(handler)
    first = scan(client).json()["results"][0]
    second = scan(client).json()["results"][0]
    assert len(calls) == 2  # one registry + one OSV request across both scans
    assert second["registry"]["evidence"][0]["cached"] is True
    assert second["registry"]["evidence"][0]["verified_at"] == first["registry"]["evidence"][0]["verified_at"]


def test_disabled_cache_refetches(client_factory):
    calls = []
    def handler(request):
        calls.append(request)
        return default_handler(request)
    client = client_factory(handler, cache_ttl_seconds=0)
    scan(client)
    scan(client)
    assert len(calls) == 4


@pytest.mark.parametrize("first_status", [429, 503])
def test_transient_retry(client_factory, first_status):
    attempts = 0
    def handler(request):
        nonlocal attempts
        if request.url.host == "pypi.org":
            attempts += 1
            if attempts == 1:
                return httpx.Response(first_status, json={}, headers={"Retry-After": "0"})
        return default_handler(request)
    result = scan(client_factory(handler, max_retries=1)).json()["results"][0]
    assert result["registry"]["state"] == "exists"
    assert attempts == 2 and result["registry"]["evidence"][0]["details"]["attempts"] == 2


def test_long_retry_after_not_retried_early(client_factory):
    attempts = 0
    def handler(request):
        nonlocal attempts
        if request.url.host == "pypi.org":
            attempts += 1
            return httpx.Response(429, json={}, headers={"Retry-After": "60"})
        return default_handler(request)
    result = scan(client_factory(handler, max_retries=1)).json()["results"][0]
    assert attempts == 1 and result["registry"]["error"] == "rate_limited"


def test_upstream_response_byte_limit(client_factory):
    def handler(request):
        if request.url.host == "pypi.org":
            return httpx.Response(200, json={"padding": "x" * 2000})
        return default_handler(request)
    result = scan(client_factory(handler, max_upstream_bytes=512)).json()["results"][0]
    assert result["registry"]["error"] == "response_too_large"
    assert result["partial_failure"]


def test_scan_io_budget(client_factory):
    def handler(request):
        if request.url.host == "pypi.org":
            return httpx.Response(200, json={"padding": "x" * 2000})
        return default_handler(request)
    result = scan(client_factory(handler, max_scan_upstream_bytes=1024)).json()["results"][0]
    assert result["registry"]["error"] == "scan_io_budget_exceeded"


def test_overall_scan_deadline_preserves_completed_registry(client_factory):
    async def handler(request):
        if request.url.host == "api.osv.dev":
            await asyncio.sleep(0.5)
        return default_handler(request)
    result = scan(client_factory(handler, scan_timeout_seconds=0.02)).json()["results"][0]
    assert result["registry"]["state"] == "exists"
    assert result["vulnerabilities"]["error"] == "scan_deadline"
    assert result["partial_failure"]


def test_bounded_global_concurrency(client_factory):
    active = 0
    peak = 0
    async def handler(request):
        nonlocal active, peak
        active += 1
        peak = max(peak, active)
        await asyncio.sleep(0.01)
        active -= 1
        return default_handler(request)
    response = client_factory(handler, max_concurrency=2).post("/api/v1/scans/packages", json={"packages": [
        {"ecosystem": "npm", "name": f"fixture-{i}", "version": "1.0.0"} for i in range(6)]})
    assert response.status_code == 200 and peak == 2
    assert not response.json()["partial_failure"]


def test_advisory_pagination_error_keeps_prior_matches(client_factory):
    def handler(request):
        if request.url.host == "api.osv.dev":
            if "page_token" in json.loads(request.content):
                return httpx.Response(503, json={})
            return httpx.Response(200, json={"vulns": [advisory()], "next_page_token": "next"})
        return default_handler(request)
    result = scan(client_factory(handler)).json()["results"][0]
    assert result["vulnerabilities"]["state"] == "matched"
    assert result["vulnerabilities"]["error"] == "upstream_failure"
    assert result["partial_failure"] and len(result["vulnerabilities"]["advisories"]) == 1


@pytest.mark.parametrize("requested,expected", [("1.0.0", "exists"), ("999.0.0", "not_found"), (None, "unresolved")])
def test_large_npm_document_uses_bounded_version_fallback(client_factory, requested, expected):
    def handler(request):
        if request.url.host == "registry.npmjs.org":
            if request.url.path == "/react":
                return httpx.Response(200, json={"padding": "x" * 2000})
            if request.url.path == "/react/999.0.0":
                return httpx.Response(404, json={})
            return httpx.Response(200, json={"name": "react", "version": "1.0.0"})
        return default_handler(request)
    result = scan(client_factory(handler, max_upstream_bytes=512), "react", requested, "npm").json()["results"][0]
    assert result["registry"]["state"] == "exists"
    assert result["registry"]["version_state"] == expected
    assert result["registry"]["metadata"]["version_count"] is None
    assert result["risk_score"]["value"] is None
    assert result["partial_failure"]  # enrichment failed, core existence was recovered
