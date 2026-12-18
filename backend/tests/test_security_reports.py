import csv
import io
from uuid import uuid4

import httpx
import pytest
from pydantic import ValidationError

from backend.app.cache import BoundedCache
from backend.app.config import Settings
from backend.app.main import create_app
from backend.app.models import ScanReport
from backend.app.reports import csv_cell, export_csv

from .conftest import ASGIClient, default_handler, scan


def test_health_swagger_and_openapi_contract(client_factory):
    client = client_factory()
    assert client.get("/api/v1/health").json()["mode"] == "authenticated"
    assert client.get("/health").status_code == 200
    assert "swagger-ui" in client.get("/docs").text
    schema = client.get("/openapi.json").json()
    assert "/api/v1/scans/packages" in schema["paths"]
    assert "ScanReport" in schema["components"]["schemas"]


def test_json_and_csv_export_roundtrip(client_factory):
    client = client_factory()
    body = scan(client, "@scope/pkg", "1.0.0", "npm").json()
    base = f"/api/v1/scans/{body['scan_id']}"
    historical = client.get(base).json()
    assert historical["retrieved_from_history"] is True
    assert {**historical, "retrieved_from_history": False} == body
    exported = client.get(base + "/report.json")
    assert exported.json() == historical
    assert "attachment" in exported.headers["content-disposition"]
    response = client.get(base + "/report.csv")
    rows = list(csv.DictReader(io.StringIO(response.text)))
    assert rows[0]["package"] == "'@scope/pkg"
    assert rows[0]["registry_state"] == "exists"
    assert response.headers["content-type"].startswith("text/csv")


def test_csv_export_with_prediction_without_shap(client_factory):
    report = ScanReport.model_validate(scan(client_factory()).json())
    report.results[0].ml = {
        "model_version": "synthetic-naming-v1", "state": "uncertain", "shap": None,
    }
    rows = list(csv.DictReader(io.StringIO(export_csv(report))))
    assert rows
    assert rows[0]["package"] == report.results[0].dependency.name
    assert rows[0]["ml_state"] == "uncertain"
    assert rows[0]["ml_shap_contributions"] == "[]"


@pytest.mark.parametrize("value", ["=SUM(1,2)", "+cmd", "-cmd", "@scope/pkg", "  =1", "\t=1", "\rfoo", "\n=1"])
def test_csv_formula_injection(value):
    assert csv_cell(value).startswith("'")


def test_expired_evicted_and_unknown_reports(client_factory):
    client = client_factory(max_reports=1)
    first = scan(client).json()["scan_id"]
    second = scan(client).json()["scan_id"]
    assert client.get(f"/api/v1/scans/{first}").status_code == 404
    assert client.get(f"/api/v1/scans/{second}").status_code == 200
    assert client.get(f"/api/v1/scans/{uuid4()}/report.json").json()["error"]["code"] == "report_not_found"
    entry = client.app.state.scanner.reports.cache.entries[second]
    entry.expires = 0
    assert client.get(f"/api/v1/scans/{second}").status_code == 404


def test_manifest_and_upload_endpoints(client_factory):
    client = client_factory()
    response = client.post("/api/v1/scans/manifests", json={"manifest_type": "package.json", "content": '{"dependencies":{"react":"18.2.0"}}'})
    assert response.status_code == 200 and response.json()["summary"]["total_dependencies"] == 1
    response = client.post("/api/v1/scans/uploads", data={"manifest_type": "requirements.txt"},
                           files={"file": ("../../ignored.txt", b"requests==2.19.1", "text/plain")})
    assert response.status_code == 200
    assert response.json()["results"][0]["dependency"]["name"] == "requests"


def test_invalid_encoding_and_oversized_upload(client_factory):
    client = client_factory(max_manifest_bytes=256)
    assert client.post("/api/v1/scans/uploads", data={"manifest_type": "requirements.txt"},
                       files={"file": ("x", b"\xff\xfe", "text/plain")}).status_code == 422
    response = client.post("/api/v1/scans/uploads", data={"manifest_type": "requirements.txt"},
                           files={"file": ("x", b"a" * 257, "text/plain")})
    assert response.status_code == 413


def test_raw_request_limits_with_and_without_content_length(client_factory):
    client = client_factory(max_request_bytes=1024)
    assert client.post("/api/v1/scans/manifests", content=b"x" * 1025).status_code == 413
    async def streamed():
        yield b"x" * 700
        yield b"x" * 700
    response = client.post("/api/v1/scans/manifests", content=streamed())
    assert response.status_code == 413


def test_reject_compressed_body_and_unpaired_unicode(client_factory):
    client = client_factory()
    assert client.post("/api/v1/scans/packages", content=b"not compressed", headers={"Content-Encoding": "gzip"}).status_code == 415
    response = client.post("/api/v1/scans/manifests", content=b'{"manifest_type":"requirements.txt","content":"\\ud800"}', headers={"Content-Type": "application/json"})
    assert response.status_code == 422 and response.json()["error"]["code"] in {"invalid_encoding", "validation_error"}


def test_dependency_limit_before_network(client_factory):
    def no_network(_):
        raise AssertionError("No upstream request expected")
    response = client_factory(no_network, max_dependencies=1).post("/api/v1/scans/packages", json={"packages": [
        {"ecosystem": "npm", "name": "react"}, {"ecosystem": "npm", "name": "axios"}]})
    assert response.status_code == 413


@pytest.mark.parametrize("ecosystem,name,version", [("npm", "../secret", "1.0.0"), ("PyPI", "https://example.org/a", "1"),
                                                   ("npm", "foo", "http://user:secret@169.254.169.254/a"),
                                                   ("npm", "foo", "file:../../secret")])
def test_invalid_and_unsupported_references_never_network(client_factory, ecosystem, name, version):
    calls = []
    def no_network(request):
        calls.append(str(request.url))
        return httpx.Response(500)
    response = scan(client_factory(no_network), name, version, ecosystem)
    assert response.status_code == 200
    assert response.json()["results"][0]["registry"]["state"] in {"unsupported", "invalid"}
    assert not calls and "secret" not in response.text


def test_cors_origin_host_and_loopback_boundaries(client_factory):
    client = client_factory()
    assert client.get("/api/v1/health", headers={"Host": "evil.example"}).status_code == 403
    assert client.get("/api/v1/health", headers={"Origin": "https://evil.example"}).status_code == 403
    response = client.get("/api/v1/health", headers={"Origin": "http://localhost:5173"})
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert client.options("/api/v1/scans/packages", headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"}).status_code == 200
    app = create_app(Settings(_env_file=None), transport=httpx.MockTransport(default_handler))
    with ASGIClient(app, peer="192.0.2.8") as remote:
        assert remote.get("/api/v1/health").status_code == 403


def test_configuration_allows_explicit_https_domains_but_forbids_unsafe_origins():
    settings = Settings(_env_file=None, cors_origins=["https://app.example.com"])
    assert settings.cors_origins == ["https://app.example.com"]
    for origins in [["*"], ["http://frontend.example"], ["http://user:secret@localhost:5173"]]:
        with pytest.raises(ValidationError):
            Settings(_env_file=None, cors_origins=origins)


def test_production_trusted_host_and_proxy_origin():
    settings = Settings(
        _env_file=None,
        cors_origins=["https://app.example.com"],
        trusted_hosts=["app.example.com"],
        trusted_proxy_networks=["10.20.0.0/24"],
    )
    app = create_app(settings, transport=httpx.MockTransport(default_handler))
    with ASGIClient(app, peer="10.20.0.5") as client:
        response = client.get(
            "/api/v1/health",
            headers={"Host": "app.example.com", "Origin": "https://app.example.com"},
        )
        assert response.status_code == 200
        assert response.headers["access-control-allow-origin"] == "https://app.example.com"
        assert client.get("/api/v1/health", headers={"Host": "evil.example"}).status_code == 403


def test_public_host_mode_requires_render_hostname_and_exact_cors(monkeypatch):
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "deptrust-api.onrender.com")
    settings = Settings(
        _env_file=None,
        deployment_mode="public",
        cors_origins=["https://deptrust-ui.vercel.app"],
    )
    app = create_app(settings, transport=httpx.MockTransport(default_handler))
    with ASGIClient(app, peer="192.0.2.8") as client:
        headers = {
            "Host": "deptrust-api.onrender.com",
            "Origin": "https://deptrust-ui.vercel.app",
        }
        response = client.get("/api/v1/health", headers=headers)
        assert response.status_code == 200
        assert response.headers["access-control-allow-origin"] == headers["Origin"]
        assert client.get(
            "/api/v1/health",
            headers={**headers, "Origin": "https://attacker.example"},
        ).status_code == 403
        assert client.get(
            "/api/v1/health",
            headers={**headers, "Host": "attacker.onrender.com"},
        ).status_code == 403
        assert client.get(
            "/api/v1/health",
            headers={**headers, "Host": "deptrust-api.onrender.com:443"},
        ).status_code == 403
        assert client.get(
            "/api/v1/health",
            headers={"Host": "attacker.example", "X-Forwarded-Host": "deptrust-api.onrender.com"},
        ).status_code == 403


def test_validation_and_error_bodies_do_not_echo_input(client_factory):
    response = client_factory().post("/api/v1/scans/packages", json={"packages": [{"ecosystem": "secret", "name": "secret"}]})
    assert response.status_code == 422 and "secret" not in response.text


def test_rate_and_active_scan_limits(client_factory):
    client = client_factory(scans_per_minute=1)
    assert scan(client).status_code == 200
    assert scan(client).status_code == 429
    other = client_factory()
    other.app.state.scanner.active_scans = other.app.state.settings.max_active_scans
    response = scan(other)
    assert response.status_code == 429 and response.headers["Retry-After"]


def test_security_headers_and_no_scan_listing(client_factory):
    client = client_factory()
    response = client.get("/api/v1/health")
    assert response.headers["cache-control"] == "no-store"
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-request-id"]
    assert client.get("/api/v1/scans").status_code == 200


def test_ttl_lru_and_byte_budget():
    cache = BoundedCache(2, 5)
    cache.put("a", 1, 60, 3)
    cache.put("b", 2, 60, 3)
    assert cache.get("a") is None and cache.get("b") == 2
    cache.put("c", 3, 0, 1)
    assert cache.get("c") is None
    cache.entries["b"].expires = 0
    assert cache.get("b") is None and cache.bytes == 0
