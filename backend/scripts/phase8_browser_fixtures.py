"""Prepare only reserved test jobs while the native worker is stopped."""
import asyncio
import json
from datetime import timedelta
from uuid import uuid4

import httpx

from backend.app.config import ROOT, Settings
from backend.app.jobs.repository import JobRepository
from backend.app.jobs.storage import InputStore
from backend.app.models import utcnow


async def main(fixture=None):
    settings = Settings()
    fixture = fixture or json.loads((ROOT / "backend/.phase4-test-accounts.json").read_text())
    assert fixture["project_ref"] == "kwkyzvpiuqieoyxiinxe"
    account = fixture["accounts"][0]
    assert account["email"].startswith("phase4-") and account["email"].endswith("@example.test")
    async with httpx.AsyncClient(timeout=15, trust_env=False) as client:
        headers = {"apikey": settings.supabase_secret_key.get_secret_value()}
        response = await client.get(settings.supabase_url + "/auth/v1/admin/users/" + account["id"], headers=headers)
        response.raise_for_status()
        assert response.json()["email"] == account["email"]
        repo = JobRepository(client, settings)
        store = InputStore(settings.job_input_dir)
        output = {}
        for purpose in ("cancel", "retry"):
            ref, digest = store.put(account["id"], {"packages": [{"name": "react", "ecosystem": "npm", "version": "18.2.0"}], "strategy": "hybrid", "scan_name": "Reserved browser " + purpose + " fixture"})
            job = await repo.command("submit", account["id"], data={"kind": "manual", "key": str(uuid4()), "sha256": digest, "input_ref": ref, "scan_name": "Reserved browser " + purpose + " fixture"})
            output[purpose] = job["id"]
            if purpose == "cancel":
                response = await client.patch(settings.supabase_url + "/rest/v1/scan_jobs", headers=headers, params={"id": "eq." + job["id"]}, json={"available_at": (utcnow() + timedelta(minutes=30)).isoformat()})
                response.raise_for_status()
            else:
                claim = await repo.command("claim", job=job["id"], data={"worker_id": "fixture-browser-setup"})
                assert claim
                failed = await repo.command("error", job=job["id"], data={"lease": claim["lease_token"], "code": "transient_failure", "retry": False})
                assert failed["state"] == "failed"
        await repo.command("worker_heartbeat", data={"worker_id": "fixture-browser-setup", "state": "stopped"})
    (ROOT / ".runtime/phase8-browser-fixtures.json").write_text(json.dumps(output))
    print("Two reserved owner jobs prepared; no real account privileges changed.")


if __name__ == "__main__":
    asyncio.run(main())
