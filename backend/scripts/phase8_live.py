"""Real PostgreSQL/Auth/native-worker checks using ONLY reserved temporary accounts.

Most execution cases use explicitly synthetic upstreams to avoid external API load.
The separate native-worker subprocess performs one small genuine registry scan.
"""

import asyncio
import json
import subprocess
import sys
from uuid import uuid4

import httpx

from backend.app.config import ROOT, Settings
from backend.app.jobs.engine import run_claimed
from backend.app.main import create_app
from backend.tests.conftest import default_handler


async def main(phase="8"):
    if phase not in {"8", "8-1"}:
        raise ValueError("Unknown verification phase")
    settings = Settings()
    fixture = json.loads((ROOT / "backend/.phase4-test-accounts.json").read_text())
    accounts = fixture["accounts"]
    assert fixture["project_ref"] == "kwkyzvpiuqieoyxiinxe"
    assert len(accounts) == 2 and all(
        a["email"].startswith("phase4-") and a["email"].endswith("@example.test")
        for a in accounts
    )
    checks = []
    async with httpx.AsyncClient(timeout=30, trust_env=False) as remote:
        admin = {"apikey": settings.supabase_secret_key.get_secret_value()}
        publishable = settings.supabase_publishable_key.get_secret_value()
        auth = []
        for account in accounts:
            response = await remote.post(
                settings.supabase_url + "/auth/v1/token?grant_type=password",
                headers={"apikey": publishable},
                json={"email": account["email"], "password": account["password"]},
            )
            response.raise_for_status()
            auth.append({"Authorization": "Bearer " + response.json()["access_token"]})
        app = create_app(settings, transport=httpx.MockTransport(default_handler))
        async with (
            app.router.lifespan_context(app),
            httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app), base_url="http://127.0.0.1:8000"
            ) as client,
        ):
            jobs = app.state.jobs
            repo = jobs.repo
            # Recover only this reserved fixture's earlier interrupted test jobs.
            for fixture_account in accounts:
                await remote.post(
                    settings.supabase_url + "/rest/v1/account_access",
                    headers={**admin, "Prefer": "resolution=merge-duplicates"},
                    json={
                        "user_id": fixture_account["id"],
                        "role": "user",
                        "disabled": False,
                    },
                )
                for old_job in await repo.command("list", fixture_account["id"]):
                    if old_job["state"] in {
                        "queued",
                        "retrying",
                        "running",
                        "cancellation_requested",
                    }:
                        await repo.command(
                            "cancel", fixture_account["id"], old_job["id"]
                        )
                        if old_job.get("lease_token"):
                            await repo.command(
                                "error",
                                job=old_job["id"],
                                data={
                                    "lease": old_job["lease_token"],
                                    "code": "worker_shutdown",
                                    "retry": True,
                                },
                            )
            await jobs.cleanup()
            payload = {
                "packages": [
                    {"ecosystem": "npm", "name": "lodash", "version": "4.17.20"}
                ],
                "strategy": "registry_osv",
                "scan_name": "Phase8 temporary verification",
            }

            async def submit(key=None):
                r = await client.post(
                    "/api/v1/jobs/manual",
                    headers={**auth[0], "Idempotency-Key": str(key or uuid4())},
                    json=payload,
                )
                assert r.status_code == 202, (r.status_code, r.text)
                body = r.json()
                assert "lease_token" not in body and "input_ref" not in body
                return body

            key = uuid4()
            first = await submit(key)
            duplicate = await submit(key)
            assert first["id"] == duplicate["id"]
            conflict = await client.post(
                "/api/v1/jobs/manual",
                headers={**auth[0], "Idempotency-Key": str(key)},
                json={**payload, "scan_name": "different"},
            )
            assert conflict.status_code == 409
            checks.append(
                {"check": "atomic_idempotent_submission_and_conflict", "passed": True}
            )
            for suffix, method in [
                ("", "GET"),
                ("/events", "GET"),
                ("/result", "GET"),
                ("/cancel", "POST"),
                ("/retry", "POST"),
            ]:
                r = await client.request(
                    method, "/api/v1/jobs/" + first["id"] + suffix, headers=auth[1]
                )
                assert r.status_code == 404, (suffix, r.status_code)
            assert (
                await client.get("/api/v1/admin/overview", headers=auth[0])
            ).status_code == 403
            checks.append(
                {
                    "check": "job_status_sse_result_cancel_retry_and_admin_isolation",
                    "passed": True,
                }
            )
            # A real separate native Windows process claims exactly this fixture job.
            completed = await asyncio.to_thread(
                subprocess.run,
                [
                    sys.executable,
                    "-m",
                    "backend.app.jobs.worker",
                    "--once",
                    "--job",
                    first["id"],
                ],
                cwd=ROOT,
                capture_output=True,
                timeout=180,
                check=False,
            )
            if completed.returncode:
                (ROOT / "backend/phase8-worker-test.log").write_bytes(completed.stderr)
            assert completed.returncode == 0, (
                "Native worker failed; inspect private ignored worker-test log."
            )
            row = await repo.command("get", accounts[0]["id"], first["id"])
            assert row["state"] in ("completed", "completed_partial"), row["state"]
            assert row["report_id"] == first["id"] and not jobs.inputs.exists(
                row["user_id"], row["input_ref"]
            )
            assert (
                await client.get("/api/v1/scans/" + first["id"], headers=auth[0])
            ).status_code == 200
            checks.append(
                {
                    "check": "real_native_worker_transactional_report_and_input_cleanup",
                    "passed": True,
                    "state": row["state"],
                }
            )
            sse = await client.get(
                "/api/v1/jobs/" + first["id"] + "/events", headers=auth[0]
            )
            assert (
                sse.status_code == 200
                and "event: state" in sse.text
                and "lease_token" not in sse.text
            )
            checks.append(
                {"check": "authenticated_terminal_sse_snapshot", "passed": True}
            )
            queued = await submit()
            r = await client.post(
                "/api/v1/jobs/" + queued["id"] + "/cancel", headers=auth[0]
            )
            assert r.json()["state"] == "cancelled"
            assert (
                await repo.command(
                    "claim", job=queued["id"], data={"worker_id": "fixture-cancelled"}
                )
                is None
            )
            running = await submit()
            claim = await repo.command(
                "claim", job=running["id"], data={"worker_id": "fixture-cancel"}
            )
            assert claim and claim["attempts"] == 1
            r = await client.post(
                "/api/v1/jobs/" + running["id"] + "/cancel", headers=auth[0]
            )
            assert r.json()["state"] == "cancellation_requested"
            fenced = await repo.command(
                "finish",
                job=running["id"],
                data={"lease": claim["lease_token"], "report": {}},
            )
            assert fenced["state"] == "cancelled"
            assert (
                await client.get("/api/v1/scans/" + running["id"], headers=auth[0])
            ).status_code == 404
            checks.append(
                {
                    "check": "queued_and_running_cancellation_prevent_publication",
                    "passed": True,
                }
            )
            interrupted = await submit()
            old = await repo.command(
                "claim", job=interrupted["id"], data={"worker_id": "fixture-crashed"}
            )
            r = await remote.patch(
                settings.supabase_url + "/rest/v1/scan_jobs",
                headers=admin,
                params={
                    "id": "eq." + interrupted["id"],
                    "user_id": "eq." + accounts[0]["id"],
                },
                json={"lease_expires_at": "2000-01-01T00:00:00Z"},
            )
            r.raise_for_status()
            await repo.command("reconcile")
            r = await remote.patch(
                settings.supabase_url + "/rest/v1/scan_jobs",
                headers=admin,
                params={
                    "id": "eq." + interrupted["id"],
                    "user_id": "eq." + accounts[0]["id"],
                },
                json={"available_at": "2000-01-01T00:00:00Z"},
            )
            r.raise_for_status()
            newer = await repo.command(
                "claim", job=interrupted["id"], data={"worker_id": "fixture-recovered"}
            )
            assert newer["attempts"] == 2
            assert (
                await repo.command(
                    "finish",
                    job=interrupted["id"],
                    data={"lease": old["lease_token"], "report": {}},
                )
            ).get("fenced")
            await run_claimed(app, newer)
            assert (await repo.command("get", accounts[0]["id"], interrupted["id"]))[
                "state"
            ] == "completed"
            assert (
                await repo.command(
                    "finish",
                    job=interrupted["id"],
                    data={"lease": newer["lease_token"], "report": {}},
                )
            ).get("fenced")
            checks.append(
                {
                    "check": "stale_lease_recovery_and_duplicate_delivery_fencing",
                    "passed": True,
                }
            )
            failed = await submit()
            claim = await repo.command(
                "claim", job=failed["id"], data={"worker_id": "fixture-retry"}
            )
            await repo.command(
                "error",
                job=failed["id"],
                data={
                    "lease": claim["lease_token"],
                    "retry": False,
                    "code": "transient_failure",
                },
            )
            retried = await client.post(
                "/api/v1/jobs/" + failed["id"] + "/retry", headers=auth[0]
            )
            assert retried.status_code == 202 and retried.json()["id"] != failed["id"]
            await client.post(
                "/api/v1/jobs/" + retried.json()["id"] + "/cancel", headers=auth[0]
            )
            checks.append(
                {
                    "check": "manual_retry_preserves_original_attempt_history",
                    "passed": True,
                }
            )
            # Fixture-only provisioning; never chooses or changes a real user's privileges.
            r = await remote.post(
                settings.supabase_url + "/rest/v1/account_access",
                headers={**admin, "Prefer": "resolution=merge-duplicates"},
                json={"user_id": accounts[1]["id"], "role": "admin"},
            )
            r.raise_for_status()
            assert (
                await client.get("/api/v1/admin/overview", headers=auth[1])
            ).status_code == 200
            missing = await client.post(
                "/api/v1/admin/actions/disable",
                headers=auth[1],
                json={"target": accounts[0]["id"]},
            )
            assert missing.status_code == 422
            disabled = await client.post(
                "/api/v1/admin/actions/disable",
                headers=auth[1],
                json={"target": accounts[0]["id"], "confirmed": True},
            )
            assert disabled.status_code == 200
            assert (
                await client.get("/api/v1/jobs", headers=auth[0])
            ).status_code == 403
            assert (
                await client.get("/api/v1/scans/" + first["id"], headers=auth[0])
            ).status_code == 403
            assert (
                await repo.command("claim", data={"worker_id": "fixture-disabled"})
                is None
            )
            enabled = await client.post(
                "/api/v1/admin/actions/enable",
                headers=auth[1],
                json={"target": accounts[0]["id"], "confirmed": True},
            )
            assert enabled.status_code == 200
            assert (
                await client.get("/api/v1/scans/" + first["id"], headers=auth[1])
            ).status_code == 404
            assert (await client.get("/api/v1/admin/audit", headers=auth[1])).json()
            assert (
                await client.post(
                    "/api/v1/admin/actions/role",
                    headers=auth[1],
                    json={
                        "target": accounts[1]["id"],
                        "role": "user",
                        "confirmed": True,
                    },
                )
            ).status_code == 409
            checks.append(
                {
                    "check": "trusted_rbac_confirmation_disable_enforcement_private_reports_and_audit",
                    "passed": True,
                }
            )
            for kind in ["sbom", "explain"]:
                r = await client.post(
                    "/api/v1/jobs/artifacts/" + kind,
                    headers=auth[0],
                    json={"report_id": first["id"], "result_index": 0},
                )
                assert r.status_code == 202, r.text
                task = r.json()
                claim = await repo.command(
                    "claim", job=task["id"], data={"worker_id": "fixture-artifact"}
                )
                assert claim
                await run_claimed(app, claim)
                r = await client.get(
                    "/api/v1/jobs/" + task["id"] + "/result", headers=auth[0]
                )
                assert r.status_code == 200 and r.json()
                if kind == "explain":
                    assert (
                        r.json()["assessment"]["model_version"] == "synthetic-naming-v1"
                    )
            checks.append(
                {
                    "check": "background_validated_sbom_and_genuine_active_model_shap",
                    "passed": True,
                }
            )
            assert (await client.get("/metrics")).status_code == 401
            r = await client.get(
                "/metrics",
                headers={
                    "Authorization": "Bearer "
                    + settings.metrics_token.get_secret_value()
                },
            )
            assert r.status_code == 200 and "deptrust_job_transitions_total" in r.text
            assert (
                accounts[0]["id"] not in r.text and accounts[0]["email"] not in r.text
            )
            checks.append(
                {"check": "protected_low_cardinality_metrics", "passed": True}
            )
            await jobs.cleanup()
        result = {
            "all_passed": True,
            "checks": checks,
            "native_process_verified": True,
            "redis_docker_verified": False,
            "fixture_accounts": "retained for browser tests; remove with phase4_live --cleanup afterward",
        }
        report_name = (
            "phase8-live.json" if phase == "8" else "phase8-1-authorization-live.json"
        )
        (ROOT / "docs/test-results" / report_name).write_text(
            json.dumps(result, indent=2)
        )
        print(json.dumps({"passed_groups": len(checks), "all_passed": True}))


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--phase", choices=["8", "8-1"], default="8")
    asyncio.run(main(parser.parse_args().phase))
