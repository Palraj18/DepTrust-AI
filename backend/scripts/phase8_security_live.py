"""Actual RLS and deletion/revocation checks using only reserved test accounts."""

import asyncio
import json
from uuid import uuid4

import httpx

from backend.app.config import ROOT, Settings


async def main(phase="8"):
    if phase not in {"8", "8-1"}:
        raise ValueError("Unknown verification phase")
    settings = Settings()
    fixtures = json.loads((ROOT / "backend/.phase4-test-accounts.json").read_text())[
        "accounts"
    ]
    assert len(fixtures) == 2 and all(
        a["email"].endswith("example.test") for a in fixtures
    )
    publishable = settings.supabase_publishable_key.get_secret_value()
    checks = []
    async with (
        httpx.AsyncClient(timeout=30, trust_env=False) as remote,
        httpx.AsyncClient(
            base_url="http://127.0.0.1:8000", timeout=90, trust_env=False
        ) as api,
    ):
        headers = []
        for account in fixtures:
            response = await remote.post(
                settings.supabase_url + "/auth/v1/token?grant_type=password",
                headers={"apikey": publishable},
                json={"email": account["email"], "password": account["password"]},
            )
            response.raise_for_status()
            headers.append(
                {
                    "apikey": publishable,
                    "Authorization": "Bearer " + response.json()["access_token"],
                }
            )
        own = await remote.get(
            settings.supabase_url + "/rest/v1/scan_jobs",
            headers=headers[0],
            params={"select": "id,user_id,state"},
        )
        own.raise_for_status()
        assert own.json() and all(r["user_id"] == fixtures[0]["id"] for r in own.json())
        foreign = await remote.get(
            settings.supabase_url + "/rest/v1/scan_jobs",
            headers=headers[1],
            params={"select": "id", "user_id": "eq." + fixtures[0]["id"]},
        )
        assert foreign.status_code == 200 and foreign.json() == []
        anonymous = await remote.get(
            settings.supabase_url + "/rest/v1/scan_jobs",
            headers={"apikey": publishable},
            params={"select": "id"},
        )
        assert anonymous.status_code in {401, 403}
        private_columns = await remote.get(
            settings.supabase_url + "/rest/v1/scan_jobs",
            headers=headers[0],
            params={"select": "input_ref,lease_token"},
        )
        assert private_columns.status_code in {401, 403}
        for table, payload in [
            ("scan_jobs", {"state": "completed"}),
            ("account_access", {"role": "admin"}),
        ]:
            response = await remote.patch(
                settings.supabase_url + "/rest/v1/" + table,
                headers=headers[0],
                params={
                    "id" if table == "scan_jobs" else "user_id": "eq."
                    + (
                        own.json()[0]["id"]
                        if table == "scan_jobs"
                        else fixtures[0]["id"]
                    )
                },
                json=payload,
            )
            assert response.status_code in {401, 403}
        for rpc, payload in [
            ("deptrust_job_command", {"p_op": "statistics"}),
            (
                "deptrust_provision_admin",
                {"p_target": fixtures[0]["id"], "p_confirmed": True},
            ),
            (
                "deptrust_request_capacity",
                {"p_user": fixtures[0]["id"], "p_token": str(uuid4())},
            ),
        ]:
            response = await remote.post(
                settings.supabase_url + "/rest/v1/rpc/" + rpc,
                headers=headers[0],
                json=payload,
            )
            assert response.status_code in {401, 403, 404}
        checks.append(
            {
                "check": "direct_rls_owner_columns_writes_and_service_only_rpcs",
                "passed": True,
            }
        )
        response = await remote.put(
            settings.supabase_url + "/auth/v1/user",
            headers=headers[0],
            json={"data": {"role": "admin"}},
        )
        response.raise_for_status()
        assert (
            await api.get("/api/v1/admin/overview", headers=headers[0])
        ).status_code == 403
        checks.append(
            {"check": "user_editable_admin_metadata_does_not_authorize", "passed": True}
        )
        response = await api.post(
            "/api/v1/scans/packages",
            headers=headers[0],
            json={
                "packages": [
                    {"name": "react", "ecosystem": "npm", "version": "18.2.0"}
                ],
                "strategy": "registry_only",
            },
        )
        assert response.status_code == 200, response.status_code
        report_id = response.json()["scan_id"]
        response = await api.post(
            "/api/v1/jobs/artifacts/sbom",
            headers=headers[0],
            json={"report_id": report_id},
        )
        assert response.status_code == 202
        job_id = response.json()["id"]
        for _ in range(45):
            response = await api.get("/api/v1/jobs/" + job_id, headers=headers[0])
            if response.json()["state"] in {
                "completed",
                "failed",
                "cancelled",
                "expired",
            }:
                break
            await asyncio.sleep(2)
        assert response.json()["state"] == "completed"
        assert (
            await api.get("/api/v1/jobs/" + job_id + "/result", headers=headers[0])
        ).status_code == 200
        deletion = await api.delete("/api/v1/scans/" + report_id, headers=headers[0])
        assert deletion.status_code == 200, deletion.status_code
        assert (
            await api.get("/api/v1/jobs/" + job_id + "/result", headers=headers[0])
        ).status_code == 404
        checks.append(
            {
                "check": "owned_report_deletion_revokes_completed_private_artifact",
                "passed": True,
            }
        )
    (ROOT / f"docs/test-results/phase{phase}-security-live.json").write_text(
        json.dumps(
            {
                "all_passed": True,
                "checks": checks,
                "real_postgres": True,
                "worker_backend": "containerized_celery" if phase == "8-1" else "native",
            },
            indent=2,
        )
    )
    print(json.dumps({"passed_groups": len(checks), "all_passed": True}))


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--phase", choices=["8", "8-1"], default="8")
    asyncio.run(main(parser.parse_args().phase))
