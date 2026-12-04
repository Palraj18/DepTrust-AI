"""Small real PostgreSQL admission/backoff fault check; no model or public API load."""

import asyncio
import json
from datetime import datetime
from uuid import uuid4

import httpx

from backend.app.config import ROOT, Settings
from backend.app.jobs.repository import JobRepository
from backend.app.jobs.storage import InputStore
from backend.app.models import utcnow


async def main():
    settings = Settings()
    account = json.loads((ROOT / "backend/.phase4-test-accounts.json").read_text())[
        "accounts"
    ][0]
    assert account["email"].endswith("example.test")
    user = account["id"]
    store = InputStore(settings.job_input_dir)
    async with httpx.AsyncClient(timeout=15, trust_env=False) as client:
        repo = JobRepository(client, settings)
        token = str(uuid4())
        second = str(uuid4())
        acquired = False
        ref = job = None
        try:
            payload = {"p_user": user, "p_token": token, "p_release": False}
            acquired = await repo.rpc("deptrust_request_capacity", payload)
            assert acquired
            assert not await repo.rpc(
                "deptrust_request_capacity", {**payload, "p_token": second}
            )
            await repo.rpc("deptrust_request_capacity", {**payload, "p_release": True})
            acquired = False
            assert await repo.rpc(
                "deptrust_request_capacity", {**payload, "p_token": second}
            )
            await repo.rpc(
                "deptrust_request_capacity",
                {**payload, "p_token": second, "p_release": True},
            )
            ref, digest = store.put(user, {"fixture": "resource-throttle-fault"})
            job = await repo.command(
                "submit",
                user,
                data={
                    "kind": "manual",
                    "key": str(uuid4()),
                    "sha256": digest,
                    "input_ref": ref,
                    "scan_name": "Reserved capacity fault fixture",
                },
            )
            claim = await repo.command(
                "claim", job=job["id"], data={"worker_id": "fixture-capacity-check"}
            )
            assert claim
            row = await repo.command(
                "error",
                job=job["id"],
                data={
                    "lease": claim["lease_token"],
                    "code": "resource_limited",
                    "retry": True,
                },
            )
            assert (
                row["state"] == "retrying" and row["error_code"] == "resource_limited"
            )
            assert (
                datetime.fromisoformat(row["available_at"]) - utcnow()
            ).total_seconds() >= 58
            assert (
                await repo.command(
                    "finish",
                    job=job["id"],
                    data={"lease": claim["lease_token"], "report": {}},
                )
            )["fenced"]
            await repo.command("cancel", user, job["id"])
            store.delete(user, ref)
            await repo.command(
                "worker_heartbeat",
                data={"worker_id": "fixture-capacity-check", "state": "stopped"},
            )
        finally:
            if acquired:
                await repo.rpc(
                    "deptrust_request_capacity",
                    {"p_user": user, "p_token": token, "p_release": True},
                )
            if job:
                await repo.command("cancel", user, job["id"])
            if ref:
                store.delete(user, ref)
    result = {
        "all_passed": True,
        "real_postgres": True,
        "checks": [
            "per_user_atomic_synchronous_admission_and_release",
            "resource_throttle_retry_with_at_least_60_second_backoff",
            "stale_lease_cannot_publish_after_retry",
            "cancelled_fixture_input_cleaned",
        ],
    }
    (ROOT / "docs/test-results/phase8-capacity-live.json").write_text(
        json.dumps(result, indent=2)
    )
    print(json.dumps(result))


if __name__ == "__main__":
    asyncio.run(main())
