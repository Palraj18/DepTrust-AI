"""Real localhost → registry/OSV → report/export check.

The deliberately nonexistent name is a synthetic service probe, not AI-origin
research data. All requests are metadata-only. Run from the repository root.
"""

import csv
import io
import json
from pathlib import Path

import httpx

from backend.app.models import utcnow


def main() -> None:
    outcomes = []
    with httpx.Client(base_url="http://127.0.0.1:8000", timeout=90, trust_env=False) as client:
        health = client.get("/api/v1/health")
        assert health.status_code == 200 and health.json()["mode"] == "local_only"
        outcomes.append({"check": "health", "status": 200})
        swagger = client.get("/docs")
        assert swagger.status_code == 200 and "swagger-ui" in swagger.text
        outcomes.append({"check": "swagger_html", "status": 200, "browser_assets_tested": False})
        schema = client.get("/openapi.json")
        assert schema.status_code == 200
        assert "ErrorResponse" in schema.json()["components"]["schemas"]
        payload = {"packages": [
            {"ecosystem": "npm", "name": "lodash", "version": "4.17.20"},
            {"ecosystem": "PyPI", "name": "requests", "version": "2.19.1"},
            {"ecosystem": "npm", "name": "@types/is-number", "version": "3.0.0"},
            {"ecosystem": "PyPI", "name": "requests", "version": ">=2.0"},
            {"ecosystem": "npm", "name": "deptrust-phase2-probe-6f75f67d8c184", "version": "1.0.0"},
            {"ecosystem": "PyPI", "name": "requests", "version": "999999.0.0"},
            {"ecosystem": "npm", "name": "local-fixture", "version": "file:../fixture"},
        ]}
        response = client.post("/api/v1/scans/packages", json=payload)
        response.raise_for_status()
        report = response.json()
        assert report["summary"]["registry"] == {"exists": 5, "not_found_public": 1, "unsupported": 1}
        assert report["summary"]["vulnerable_dependencies"] == 2
        assert report["results"][3]["vulnerabilities"]["state"] == "version_unresolved"
        assert report["results"][5]["registry"]["version_state"] == "not_found"
        outcomes.append({"check": "manual_mixed_scan", "status": response.status_code,
                         "summary": report["summary"], "duration_ms": report["processing_duration_ms"]})
        base = "/api/v1/scans/" + report["scan_id"]
        assert client.get(base).json() == report
        json_export = client.get(base + "/report.json")
        assert json_export.status_code == 200 and json_export.json() == report
        csv_export = client.get(base + "/report.csv")
        rows = list(csv.DictReader(io.StringIO(csv_export.text)))
        assert csv_export.status_code == 200 and rows
        outcomes.append({"check": "report_retrieval_and_exports", "status": 200, "csv_rows": len(rows)})
        response = client.post("/api/v1/scans/manifests", json={
            "manifest_type": "package.json", "content": '{"dependencies":{"react":"18.2.0"}}'})
        response.raise_for_status()
        manifest = response.json()
        result = manifest["results"][0]
        assert result["registry"]["state"] == "exists" and result["registry"]["version_state"] == "exists"
        outcomes.append({"check": "react_manifest_and_bounded_metadata_fallback", "status": 200,
                         "registry_state": result["registry"]["state"], "version_state": result["registry"]["version_state"],
                         "metadata_incomplete": result["registry"]["metadata"].get("metadata_incomplete", False),
                         "partial_failure": manifest["partial_failure"], "duration_ms": manifest["processing_duration_ms"]})
        response = client.post("/api/v1/scans/uploads", data={"manifest_type": "requirements.txt"},
                               files={"file": ("requirements.txt", b"requests==2.19.1\n", "text/plain")})
        response.raise_for_status()
        upload = response.json()
        assert upload["results"][0]["registry"]["state"] == "exists"
        outcomes.append({"check": "requirements_upload", "status": 200, "duration_ms": upload["processing_duration_ms"]})
        summary = {"verified_at": utcnow().isoformat(), "base_url": str(client.base_url),
                   "scope": "Live implementation smoke checks; not scientific evaluation. Absence probe is synthetic.",
                   "outcomes": outcomes, "all_passed": True}
        root = Path(__file__).resolve().parents[2]
        out = root / "docs" / "examples"
        out.mkdir(parents=True, exist_ok=True)
        (out / "live_scan.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
        (out / "live_integration_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
        (root / "docs" / "openapi.json").write_text(json.dumps(schema.json(), indent=2), encoding="utf-8")
        print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
