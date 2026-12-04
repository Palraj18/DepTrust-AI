import json

import httpx
import pytest

from .conftest import advisory, default_handler, npm_doc, pypi_doc, scan


@pytest.mark.parametrize("ecosystem,name,version", [("npm", "react", "18.2.0"), ("npm", "@scope/pkg", "1.0.0"), ("PyPI", "Requests", "2.19.1")])
def test_valid_packages(client_factory, ecosystem, name, version):
    response = scan(client_factory(), name, version, ecosystem)
    assert response.status_code == 200
    result = response.json()["results"][0]
    assert result["registry"]["state"] == "exists"
    assert result["registry"]["version_state"] == "exists"
    assert result["vulnerabilities"]["state"] == "no_known_advisories"
    assert result["risk_score"]["value"] == 0
    assert "safe" not in result


@pytest.mark.parametrize("ecosystem", ["npm", "PyPI"])
def test_missing_requires_confirmation(client_factory, ecosystem):
    calls = []
    def handler(request):
        calls.append(request.url)
        return default_handler(request)
    response = scan(client_factory(handler), "missing-fixture", "1.0.0", ecosystem)
    result = response.json()["results"][0]
    assert result["registry"]["state"] == "not_found_public"
    assert len(result["registry"]["evidence"]) == 3
    finding = next(f for f in result["findings"] if f["finding_type"] == "package_not_found")
    assert "AI origin is not proven" in finding["confidence_limitations"]
    assert len(calls) == 4


def test_inconsistent_absence_is_unknown(client_factory):
    def handler(request):
        if request.url.host == "registry.npmjs.org":
            return httpx.Response(404, json={"error": "not found"})
        return default_handler(request)
    result = scan(client_factory(handler), "missing-fixture", "1.0.0", "npm").json()["results"][0]
    assert result["registry"]["state"] == "unknown"
    assert result["registry"]["error"] == "absence_not_confirmed"


@pytest.mark.parametrize("ecosystem", ["npm", "PyPI"])
def test_missing_version_distinct_from_missing_package(client_factory, ecosystem):
    result = scan(client_factory(), "react" if ecosystem == "npm" else "requests", "999.0.0", ecosystem).json()["results"][0]
    assert result["registry"]["state"] == "exists"
    assert result["registry"]["version_state"] == "not_found"
    assert any(f["finding_type"] == "version_not_found" for f in result["findings"])


@pytest.mark.parametrize("version", [None, ">=2.0", "==2.*"])
def test_ranges_and_missing_versions_never_query_osv(client_factory, version):
    def handler(request):
        assert request.url.host != "api.osv.dev"
        return default_handler(request)
    result = scan(client_factory(handler), version=version).json()["results"][0]
    assert result["vulnerabilities"]["state"] == "version_unresolved"
    assert result["vulnerabilities"]["assessed_version"] is None
    assert any(f["finding_type"] == "version_unresolved" for f in result["findings"])


def test_exact_advisory_evidence_severity_and_fixed_versions(client_factory):
    def handler(request):
        if request.url.host == "api.osv.dev":
            return httpx.Response(200, json={"vulns": [advisory()]})
        return default_handler(request)
    body = scan(client_factory(handler)).json()
    result = body["results"][0]
    assert body["summary"]["vulnerable_dependencies"] == 1
    item = result["vulnerabilities"]["advisories"][0]
    assert item["fixed_versions"] == ["9.0.0"]
    assert item["severity"][0]["score"].startswith("CVSS:")
    assert item["evidence"][0]["response_sha256"]
    assert any(f["finding_type"] == "known_vulnerability" for f in result["findings"])


def test_advisory_alias_deduplication_withdrawal_and_pagination(client_factory):
    queries = []
    def handler(request):
        if request.url.host == "api.osv.dev":
            queries.append(json.loads(request.content))
            if len(queries) == 1:
                return httpx.Response(200, json={"vulns": [advisory(identity="TEST-A", aliases=["TEST-SHARED"])], "next_page_token": "next"})
            removed = advisory(identity="TEST-WITHDRAWN")
            removed["withdrawn"] = "2020-01-01T00:00:00Z"
            return httpx.Response(200, json={"vulns": [advisory(identity="TEST-B", aliases=["TEST-SHARED"]), removed]})
        return default_handler(request)
    result = scan(client_factory(handler)).json()["results"][0]
    assert len(result["vulnerabilities"]["advisories"]) == 1
    assert queries[1]["page_token"] == "next"
    assert result["vulnerabilities"]["advisories"][0]["aliases"] == ["TEST-A", "TEST-SHARED"]


def test_reported_malicious_requires_provenance_not_only_prefix(client_factory):
    def handler(request):
        if request.url.host == "api.osv.dev":
            return httpx.Response(200, json={"vulns": [advisory(identity="MAL-TEST-1"), advisory(identity="MAL-TEST-2", malicious=True)]})
        return default_handler(request)
    body = scan(client_factory(handler)).json()
    assert body["summary"]["reported_malicious_dependencies"] == 1
    assert body["summary"]["vulnerable_dependencies"] == 1
    items = body["results"][0]["vulnerabilities"]["advisories"]
    assert items[0]["reported_malicious"] is False
    assert items[1]["reported_malicious"] is True


@pytest.mark.parametrize("failure,error", [("timeout", "timeout"), (429, "rate_limited"), (503, "upstream_failure"),
                                           (302, "redirect_blocked"), ("html", "invalid_response")])
def test_registry_failures_never_become_absence(client_factory, failure, error):
    def handler(request):
        if request.url.host == "pypi.org":
            if failure == "timeout":
                raise httpx.ReadTimeout("secret internal text", request=request)
            if failure == "html":
                return httpx.Response(200, text="<html>failure</html>")
            return httpx.Response(failure, json={"error": "secret upstream text"}, headers={"Location": "http://169.254.169.254/"})
        return default_handler(request)
    body = scan(client_factory(handler)).json()
    result = body["results"][0]
    assert result["registry"]["state"] == "unknown" and result["registry"]["error"] == error
    assert result["risk_score"]["value"] is None
    assert body["partial_failure"] is True
    assert "secret" not in json.dumps(body)
    assert not any(f["finding_type"] == "package_not_found" for f in result["findings"])
    if failure == "timeout":
        assert "timed out" in result["findings"][0]["explanation"]


def test_osv_failure_keeps_registry_evidence(client_factory):
    def handler(request):
        return httpx.Response(503, json={}) if request.url.host == "api.osv.dev" else default_handler(request)
    result = scan(client_factory(handler)).json()["results"][0]
    assert result["registry"]["state"] == "exists"
    assert result["vulnerabilities"]["state"] == "unknown" and result["partial_failure"]
    assert any(f["rule_id"] == "advisory.unknown" for f in result["findings"])


def test_partial_scan_keeps_other_packages(client_factory):
    def handler(request):
        if request.url.host == "registry.npmjs.org":
            raise httpx.ConnectError("offline", request=request)
        return default_handler(request)
    response = client_factory(handler).post("/api/v1/scans/packages", json={"packages": [
        {"ecosystem": "npm", "name": "react", "version": "18.2.0"},
        {"ecosystem": "PyPI", "name": "requests", "version": "2.19.1"}]})
    body = response.json()
    assert body["summary"]["registry"] == {"unknown": 1, "exists": 1}
    assert body["summary"]["partial_failures"] == 1


@pytest.mark.parametrize("strategy,osv_calls,scored", [("registry_only", 0, False), ("registry_osv", 1, False), ("hybrid", 1, True)])
def test_strategy_boundaries(client_factory, strategy, osv_calls, scored):
    calls = []
    def handler(request):
        if request.url.host == "api.osv.dev":
            calls.append(request)
        return default_handler(request)
    result = scan(client_factory(handler), strategy=strategy).json()["results"][0]
    assert len(calls) == osv_calls
    assert (result["risk_score"]["value"] is not None) == scored


def test_configurable_risk_score_and_missing_metadata(client_factory):
    def handler(request):
        if request.url.host == "registry.npmjs.org":
            return httpx.Response(200, json=npm_doc("reactx", ["1.0.0"], recent=True))
        return default_handler(request)
    result = scan(client_factory(handler, recent_release_weight=3, single_release_weight=4, similar_name_weight=5),
                  "reactx", "1.0.0", "npm").json()["results"][0]
    assert result["risk_score"]["value"] == 12
    assert result["risk_score"]["contributions"] == {"recent_release": 3, "single_release": 4, "similar_name": 5}
    assert len([f for f in result["findings"] if f["rule_id"].startswith("heuristic.")]) == 3


def test_missing_age_does_not_become_zero_score(client_factory):
    def handler(request):
        if request.url.host == "pypi.org":
            doc = pypi_doc()
            doc["releases"] = {"2.19.1": []}
            return httpx.Response(200, json=doc)
        return default_handler(request)
    result = scan(client_factory(handler)).json()["results"][0]
    assert result["risk_score"]["value"] is None
    assert result["risk_score"]["contributions"]["recent_release"] is None
    assert any(f["rule_id"] == "metadata.no_files" for f in result["findings"])


def test_evidence_fields_and_empty_advisory_explanation(client_factory):
    result = scan(client_factory()).json()["results"][0]
    for finding in result["findings"]:
        assert finding["evidence"] and finding["confidence_limitations"] and finding["recommended_action"]
        assert finding["evidence"][0]["verified_at"]
    finding = next(f for f in result["findings"] if f["finding_type"] == "no_known_advisories")
    assert "not proof of safety" in finding["confidence_limitations"]


def test_package_mismatch_is_not_a_valid_advisory_match(client_factory):
    def handler(request):
        if request.url.host == "api.osv.dev":
            return httpx.Response(200, json={"vulns": [advisory(name="different-package")]})
        return default_handler(request)
    result = scan(client_factory(handler)).json()["results"][0]
    assert result["vulnerabilities"]["state"] == "unknown"
    assert result["vulnerabilities"]["advisories"] == []


def test_removed_package_and_reported_malicious_are_simultaneous_facts(client_factory):
    def handler(request):
        if request.url.host == "api.osv.dev":
            return httpx.Response(200, json={"vulns": [advisory(name="missing-fixture", ecosystem="npm", malicious=True)]})
        return default_handler(request)
    result = scan(client_factory(handler), "missing-fixture", "1.0.0", "npm").json()["results"][0]
    assert result["registry"]["state"] == "not_found_public"
    assert {"package_not_found", "reported_malicious"}.issubset({f["finding_type"] for f in result["findings"]})
