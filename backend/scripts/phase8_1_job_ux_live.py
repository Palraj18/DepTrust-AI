"""Reserved-account live fixtures and evidence for the focused Phase 8.1 UX fix."""

import argparse
import asyncio
import hashlib
import json
import sys
from datetime import timedelta
from uuid import uuid4

import httpx

from backend.app.config import ROOT, Settings
from backend.app.jobs.repository import JobRepository
from backend.app.jobs.storage import InputStore
from backend.app.models import utcnow
from backend.scripts.phase8_1_live import accounts

OUTPUT = ROOT / "research/phase8_1_job_ux"


async def fingerprint(client, settings, ids):
    proof = {}
    for table, order in [("scan_reports", "id"), ("account_access", "user_id")]:
        rows = []
        for offset in range(0, 10000, 100):
            r = await client.get(
                settings.supabase_url + "/rest/v1/" + table,
                headers={"apikey": settings.supabase_secret_key.get_secret_value()},
                params={
                    "user_id": "not.in.(" + ",".join(ids) + ")",
                    "select": "*",
                    "order": order,
                    "offset": offset,
                    "limit": 100,
                },
            )
            r.raise_for_status()
            rows.extend(r.json())
            if len(r.json()) < 100:
                break
        else:
            raise AssertionError("Refuse incomplete preservation check")
        proof[table] = {
            "rows": len(rows),
            "sha256": hashlib.sha256(
                json.dumps(rows, sort_keys=True).encode()
            ).hexdigest(),
        }
    return proof


async def main(action):
    settings = Settings()
    if action not in {"states", "release"}:
        OUTPUT.mkdir(exist_ok=True)
    async with httpx.AsyncClient(timeout=30, trust_env=False) as client:
        if action in {"prepare", "preserve"}:
            if action == "prepare":
                fixture, _ = await accounts(client, settings)
            else:
                fixture_path = ROOT / "backend/.phase4-test-accounts.json"
                if fixture_path.exists():
                    fixture = json.loads(fixture_path.read_text(encoding="utf-8"))
                else:
                    cleanup = json.loads(
                        (ROOT / "docs/test-results/phase8-1-job-ux-cleanup.json").read_text(
                            encoding="utf-8"
                        )
                    )
                    fixture = {
                        "accounts": [{"id": uid} for uid in cleanup["removed_fixture_ids"]]
                    }
            proof = await fingerprint(
                client, settings, [a["id"] for a in fixture["accounts"]]
            )
            path = OUTPUT / "private-data-before.json"
            if action == "prepare":
                assert not path.exists(), "Keep the preservation baseline"
                path.write_text(json.dumps(proof, indent=2), encoding="utf-8")
            else:
                assert json.loads(path.read_text()) == proof
                (OUTPUT / "private-data-after.json").write_text(
                    json.dumps(proof, indent=2), encoding="utf-8"
                )
            print(json.dumps({"preservation": action, "credentials_printed": False}))
        elif action == "states":
            fixture = json.load(sys.stdin)
            assert fixture["project_ref"] == "kwkyzvpiuqieoyxiinxe"
            owner = fixture["accounts"][0]
            assert owner["email"].startswith("phase4-") and owner["email"].endswith(
                "@example.test"
            )
            headers = {"apikey": settings.supabase_secret_key.get_secret_value()}
            r = await client.get(
                settings.supabase_url + "/auth/v1/admin/users/" + owner["id"],
                headers=headers,
            )
            r.raise_for_status()
            assert r.json()["email"] == owner["email"]
            repo, store = (
                JobRepository(client, settings),
                InputStore(settings.job_input_dir),
            )
            output = {}
            for state in ["queued", "failed", "cancelled", "running"]:
                payload = {
                    "packages": [
                        {"ecosystem": "npm", "name": "react", "version": "18.2.0"}
                    ],
                    "strategy": "hybrid",
                    "scan_name": "Reserved UX " + state,
                }
                ref, sha = store.put(owner["id"], payload)
                row = await repo.command(
                    "submit",
                    owner["id"],
                    data={
                        "kind": "manual",
                        "key": str(uuid4()),
                        "sha256": sha,
                        "input_ref": ref,
                        "scan_name": payload["scan_name"],
                    },
                )
                output[state] = row["id"]
                if state == "queued":
                    r = await client.patch(
                        settings.supabase_url + "/rest/v1/scan_jobs",
                        headers=headers,
                        params={"id": "eq." + row["id"]},
                        json={
                            "available_at": (
                                utcnow() + timedelta(minutes=30)
                            ).isoformat()
                        },
                    )
                    r.raise_for_status()
                elif state == "cancelled":
                    await repo.command("cancel", owner["id"], row["id"])
                else:
                    claim = await repo.command(
                        "claim", job=row["id"], data={"worker_id": "fixture-job-ux"}
                    )
                    assert claim
                    if state == "failed":
                        await repo.command(
                            "error",
                            job=row["id"],
                            data={
                                "lease": claim["lease_token"],
                                "code": "transient_failure",
                                "retry": False,
                            },
                        )
                    else:
                        (ROOT / ".runtime/job-ux-lease.json").write_text(
                            json.dumps(
                                {"job": row["id"], "lease": claim["lease_token"]}
                            ),
                            encoding="utf-8",
                        )
            print(json.dumps(output))
        elif action == "release":
            path = ROOT / ".runtime/job-ux-lease.json"
            if path.exists():
                data = json.loads(path.read_text())
                repo = JobRepository(client, settings)
                await repo.command(
                    "error",
                    job=data["job"],
                    data={
                        "lease": data["lease"],
                        "code": "worker_shutdown",
                        "retry": False,
                    },
                )
                path.unlink()
                await repo.command(
                    "worker_heartbeat",
                    data={"worker_id": "fixture-job-ux", "state": "stopped"},
                )
            print("Released controlled running fixture")
        elif action == "metrics":
            _, headers = await accounts(client, settings)
            observations = []
            for operation, endpoint in [("inference", "predict"), ("shap", "explain")]:
                name = "deptrust-metric-" + uuid4().hex[:12]
                for expected in [False, True]:
                    r = await client.post(
                        "http://127.0.0.1:8000/api/v1/ml/" + endpoint,
                        headers=headers[0],
                        json={"ecosystem": "npm", "name": name},
                    )
                    r.raise_for_status()
                    value = r.json()
                    assert value["available"] and value["cache_hit"] is expected
                    if endpoint == "explain":
                        assert (
                            len(value["shap"]["contributions"]) == 19
                            and value["shap"]["additivity_error"] < 1e-5
                        )
                    observations.append(
                        {
                            "operation": operation,
                            "cache_hit": value["cache_hit"],
                            "processing_ms": value["processing_ms"],
                        }
                    )
            (OUTPUT / "fresh-cache-computations.json").write_text(
                json.dumps(observations, indent=2), encoding="utf-8"
            )
            print(json.dumps(observations))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "action", choices=["prepare", "preserve", "states", "release", "metrics"]
    )
    asyncio.run(main(parser.parse_args().action))
