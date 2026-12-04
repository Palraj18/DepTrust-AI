"""Opt-in real registry/OSV smoke checks, NOT scientific research evaluation.

Run explicitly with: python -m pytest -m live backend/tests/test_live.py
Only metadata is requested. None of the named packages is downloaded/installed.
"""

import pytest

from backend.app.auth import Identity, require_user
from backend.app.config import Settings
from backend.app.main import create_app
from backend.tests.fakes import FakeHistory

from .conftest import ASGIClient, scan


@pytest.mark.live
@pytest.mark.parametrize("ecosystem,name,version,expect_advisory", [
    ("npm", "lodash", "4.17.20", True),
    ("PyPI", "requests", "2.19.1", True),
    ("npm", "@types/is-number", "3.0.0", False),
])
def test_live_exact_package_registry_and_osv(ecosystem, name, version, expect_advisory):
    app = create_app(Settings(_env_file=None, http_timeout_seconds=15, scan_timeout_seconds=60), history_repository=FakeHistory())
    app.dependency_overrides[require_user] = lambda: Identity("11111111-1111-4111-8111-111111111111", "fixture@example.test", "synthetic-token")
    with ASGIClient(app) as client:
        response = scan(client, name, version, ecosystem)
        assert response.status_code == 200
        body = response.json()
        result = body["results"][0]
        assert result["registry"]["state"] == "exists", result["registry"]
        assert result["registry"]["version_state"] == "exists", result["registry"]
        assert result["vulnerabilities"]["state"] in {"matched", "no_known_advisories"}, result["vulnerabilities"]
        if expect_advisory:
            assert result["vulnerabilities"]["advisories"]
        assert client.get(f"/api/v1/scans/{body['scan_id']}/report.json").status_code == 200
        print({"ecosystem": ecosystem, "name": name, "version": version,
               "registry": result["registry"]["state"], "version_state": result["registry"]["version_state"],
               "advisory_ids": [a["advisory_id"] for a in result["vulnerabilities"]["advisories"]],
               "duration_ms": body["processing_duration_ms"]})
