"""Destructive-to-fixture-only recovery checks against the explicit test stack.

Stops/restarts only this Compose project's cache, broker and worker. Requires the
integration override; actual Auth, PostgreSQL, Redis and Celery remain in use.
"""

import asyncio
import json
import subprocess
import time
from uuid import uuid4

import httpx

from backend.app.config import Settings
from backend.scripts.phase8_1_live import OUTPUT, accounts, checked, wait

COMPOSE = [
    "docker",
    "compose",
    "--env-file",
    "infra/.env",
    "-f",
    "compose.yml",
    "-f",
    "infra/compose.integration.yml",
]


async def docker(*args):
    result = await asyncio.to_thread(
        subprocess.run, [*COMPOSE, *args], capture_output=True, text=True
    )
    assert result.returncode == 0, (
        "Compose fixture operation failed; inspect private local container logs"
    )


async def main():
    settings = Settings()
    base = "http://127.0.0.1:8000"
    checks = []
    admin = {"apikey": settings.supabase_secret_key.get_secret_value()}
    async with httpx.AsyncClient(timeout=45, trust_env=False) as client:
        _, auth = await accounts(client, settings)

        async def submit(slow=False):
            return checked(
                await client.post(
                    base + "/api/v1/jobs/manual",
                    headers=auth[0],
                    json={
                        "packages": [
                            {
                                "ecosystem": "npm",
                                "name": "phase8-1-slow-" + uuid4().hex
                                if slow
                                else "react",
                                "version": "18.2.0",
                            }
                        ],
                        "scan_name": "Phase8.1 reserved fault fixture",
                    },
                ),
                202,
            )

        async def private(job):
            response = await client.get(
                settings.supabase_url + "/rest/v1/scan_jobs",
                headers=admin,
                params={
                    "id": "eq." + job,
                    "select": "id,state,attempts,lease_token,report_id",
                },
            )
            return checked(response)[0]

        async def rpc(op, job, data):
            return checked(
                await client.post(
                    settings.supabase_url + "/rest/v1/rpc/deptrust_job_command",
                    headers=admin,
                    json={"p_op": op, "p_user": None, "p_job": job, "p_data": data},
                )
            )

        async def running(job):
            start = time.monotonic()
            while time.monotonic() - start < 75:
                row = await private(job)
                if row["state"] == "running":
                    return row
                assert row["state"] not in {"completed", "completed_partial", "failed"}
                await asyncio.sleep(0.5)
            raise AssertionError("Fixture never entered running state")

        async def report_count(job):
            return len(
                checked(
                    await client.get(
                        settings.supabase_url + "/rest/v1/scan_reports",
                        headers=admin,
                        params={"id": "eq." + job, "select": "id"},
                    )
                )
            )

        # A durable submission survives broker downtime, and a queued cancellation
        # is still authoritative when any old broker deliveries are later replayed.
        await docker("stop", "redis-broker")
        try:
            survivor = await submit()
            cancelled = await submit()
            checked(
                await client.post(
                    base + "/api/v1/jobs/" + cancelled["id"] + "/cancel",
                    headers=auth[0],
                )
            )
            assert (await private(survivor["id"]))["state"] == "queued"
        finally:
            await docker("up", "--no-build", "-d", "redis-broker")
        final, _ = await wait(client, base, auth[0], survivor["id"])
        assert final["state"] == "completed" and await report_count(survivor["id"]) == 1
        assert (await private(cancelled["id"]))["state"] == "cancelled"
        assert await report_count(cancelled["id"]) == 0
        checks.append(
            {
                "check": "broker_outage_durable_outbox_recovery_and_cancel",
                "passed": True,
                "recovered": survivor["id"],
                "cancelled": cancelled["id"],
            }
        )

        # Optional cache outage must retain bounded scanning and authoritative PG.
        await docker("stop", "redis-cache")
        try:
            job = await submit()
            final, _ = await wait(client, base, auth[0], job["id"])
            assert final["state"] == "completed" and await report_count(job["id"]) == 1
        finally:
            await docker("up", "--no-build", "-d", "redis-cache")
        checks.append(
            {
                "check": "cache_outage_bounded_fallback",
                "passed": True,
                "job_id": job["id"],
            }
        )

        # Kill the real worker with an in-flight public fixture request. Wait for
        # the real lease deadline/reconciliation rather than editing timestamps.
        job = await submit(slow=True)
        original = await running(job["id"])
        await docker("kill", "-s", "SIGKILL", "worker")
        await docker("up", "--no-build", "-d", "worker")
        final, states = await wait(client, base, auth[0], job["id"], timeout=240)
        assert final["state"] == "completed" and final["attempts"] >= 2
        stale = await rpc("finish", job["id"], {"lease": original["lease_token"]})
        assert stale.get("fenced") and await report_count(job["id"]) == 1
        checks.append(
            {
                "check": "real_worker_crash_expired_lease_retry_stale_finish_fenced",
                "passed": True,
                "job_id": job["id"],
                "attempts": final["attempts"],
                "observed": states,
                "reports": 1,
            }
        )

        job = await submit(slow=True)
        original = await running(job["id"])
        checked(
            await client.post(
                base + "/api/v1/jobs/" + job["id"] + "/cancel", headers=auth[0]
            )
        )
        final, _ = await wait(client, base, auth[0], job["id"])
        assert final["state"] == "cancelled"
        stale = await rpc("finish", job["id"], {"lease": original["lease_token"]})
        assert stale.get("fenced") and await report_count(job["id"]) == 0
        checks.append(
            {
                "check": "running_cancel_stale_finish_fenced",
                "passed": True,
                "reports": 0,
            }
        )

        # SIGTERM lets the solo worker finish a bounded active task before exit.
        job = await submit(slow=True)
        await running(job["id"])
        await docker("stop", "worker")
        final, _ = await wait(client, base, auth[0], job["id"])
        assert final["state"] == "completed" and await report_count(job["id"]) == 1
        await docker("up", "--no-build", "-d", "worker")
        checks.append(
            {
                "check": "graceful_worker_shutdown_finishes_once_restart",
                "passed": True,
                "job_id": job["id"],
                "reports": 1,
            }
        )

        # A duplicate actual Celery delivery cannot create another attempt/report.
        before = await private(job["id"])
        code = (
            "from backend.app.jobs.tasks import execute; execute.delay('"
            + str(uuid4())
            + "')"
        )
        # Probe an unknown UUID (safe no-op) plus the already completed fixture UUID.
        code += "; execute.delay('" + job["id"] + "')"
        await docker("exec", "-T", "backend", "python", "-c", code)
        await asyncio.sleep(5)
        after = await private(job["id"])
        assert (
            after["attempts"] == before["attempts"]
            and await report_count(job["id"]) == 1
        )
        checks.append(
            {
                "check": "duplicate_and_unknown_actual_celery_delivery_no_duplicate_effect",
                "passed": True,
            }
        )
    result = {
        "actual_infrastructure": True,
        "external_upstreams": "explicit synthetic public fixtures",
        "clock_or_lease_deadlines_modified": False,
        "checks": checks,
    }
    (OUTPUT / "faults.json").write_text(
        json.dumps(result, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    asyncio.run(main())
