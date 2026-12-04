"""Final native pagination/admin retry preflight checks using reserved accounts only."""

import json
import time

import httpx

from backend.app.config import ROOT, Settings


def main():
    settings = Settings()
    records = json.loads(
        (ROOT / ".runtime/processes.json").read_text(encoding="utf-8-sig")
    )
    if isinstance(records, dict):
        records = [records]
    port = next(r.get("api_port", 8000) for r in records if r["name"] == "backend")
    accounts = json.loads((ROOT / "backend/.phase4-test-accounts.json").read_text())[
        "accounts"
    ]
    assert all(a["email"].endswith("example.test") for a in accounts)
    old_job = json.loads((ROOT / ".runtime/phase8-browser-fixtures.json").read_text())[
        "retry"
    ]
    headers = []
    with httpx.Client(timeout=30, trust_env=False) as client:
        for account in accounts:
            response = client.post(
                settings.supabase_url + "/auth/v1/token?grant_type=password",
                headers={
                    "apikey": settings.supabase_publishable_key.get_secret_value()
                },
                json={"email": account["email"], "password": account["password"]},
            )
            response.raise_for_status()
            headers.append(
                {"Authorization": "Bearer " + response.json()["access_token"]}
            )
        base = f"http://127.0.0.1:{port}"
        first = client.get(base + "/api/v1/jobs?limit=1&offset=0", headers=headers[0])
        second = client.get(base + "/api/v1/jobs?limit=1&offset=1", headers=headers[0])
        assert first.status_code == second.status_code == 200
        assert len(first.json()["items"]) == len(second.json()["items"]) == 1
        assert first.json()["items"][0]["id"] != second.json()["items"][0]["id"]
        assert (
            not {"input_ref", "input_sha256", "lease_token"}
            & first.json()["items"][0].keys()
        )
        response = client.post(
            base + "/api/v1/admin/actions/role",
            headers=headers[1],
            json={"target": accounts[0]["id"], "confirmed": True},
        )
        assert (
            response.status_code == 422
            and response.json()["error"]["code"] == "invalid_role"
        )
        response = client.post(
            base + "/api/v1/admin/actions/retry",
            headers=headers[1],
            json={"target": old_job, "confirmed": False},
        )
        assert response.status_code == 422
        response = client.post(
            base + "/api/v1/admin/actions/retry",
            headers=headers[1],
            json={"target": old_job, "confirmed": True},
        )
        assert (
            response.status_code == 409
            and response.json()["error"]["code"] == "job_not_retryable"
        )
        assert (
            client.get(base + "/api/v1/admin/overview", headers=headers[0]).status_code
            == 403
        )
        history = client.get(base + "/api/v1/scans?limit=1", headers=headers[0])
        history.raise_for_status()
        original_id = history.json()["items"][0]["scan_id"]
        original = client.get(
            base + "/api/v1/scans/" + original_id, headers=headers[0]
        ).json()
        response = client.post(
            base + "/api/v1/admin/cache/invalidate", headers=headers[1]
        )
        response.raise_for_status()
        generation = response.json()["cache_generation"]
        assert isinstance(generation, int) and generation >= 2
        assert (
            response.json()["redis_physical_cleanup"] is False
        )  # Native Redis intentionally absent.
        response = client.post(
            base + "/api/v1/jobs/manual",
            headers=headers[0],
            json={
                "packages": [
                    {"name": "@types/is-number", "ecosystem": "npm", "version": "3.0.0"}
                ],
                "strategy": "registry_osv",
                "scan_name": "Reserved cache propagation fixture",
            },
        )
        assert response.status_code == 202
        task = response.json()
        for _ in range(40):
            row = client.get(
                base + "/api/v1/jobs/" + task["id"], headers=headers[0]
            ).json()
            if row["state"] in {
                "completed",
                "completed_partial",
                "failed",
                "cancelled",
                "expired",
            }:
                break
            time.sleep(2)
        assert row["state"] in {"completed", "completed_partial"}
        metric_headers = {
            "Authorization": "Bearer " + settings.metrics_token.get_secret_value()
        }
        for service, target_port in [
            ("api", port),
            (
                "worker",
                next(
                    r.get("worker_port", 9101)
                    for r in records
                    if r["name"] == "backend"
                ),
            ),
        ]:
            metrics = client.get(
                f"http://127.0.0.1:{target_port}/metrics", headers=metric_headers
            )
            metrics.raise_for_status()
            assert (
                f'deptrust_cache_generation{{service="{service}"}} {float(generation)}'
                in metrics.text
            )
        after = client.get(
            base + "/api/v1/scans/" + original_id, headers=headers[0]
        ).json()
        assert (
            after["scanned_at"] == original["scanned_at"]
            and after["results"] == original["results"]
        )
    result = {
        "all_passed": True,
        "actual_native_api_and_postgres": True,
        "checks": [
            "owned_job_sql_pagination_and_safe_fields",
            "missing_admin_role_rejected_without_mutation",
            "administrative_confirmation_required",
            "administrator_cannot_retry_missing_input",
            "metadata_role_does_not_authorize",
            "database_cache_generation_invalidates_without_redis",
            "independent_native_worker_synchronizes_generation_before_scan",
            "historical_report_evidence_remains_unchanged_after_invalidation",
        ],
    }
    (ROOT / "docs/test-results/phase8-final-live.json").write_text(
        json.dumps(result, indent=2)
    )
    print(json.dumps({"all_passed": True, "checks": len(result["checks"])}))


if __name__ == "__main__":
    main()
