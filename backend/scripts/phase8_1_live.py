"""Real container integration and bounded load; only reserved fixture identities.

Credentials are saved only to the existing ignored fixture file, never in proofs.
Normal live checks use actual upstreams. Load requires the explicit integration
Compose override (public upstream fixtures); Auth/Postgres/Redis/Celery stay real.
"""

import argparse
import asyncio
import json
import secrets
import statistics
import subprocess
import time
from collections import Counter
from datetime import datetime
from uuid import uuid4

import httpx
import psutil

from backend.app.config import ROOT, Settings

FIXTURE = ROOT / "backend/.phase4-test-accounts.json"
OUTPUT = ROOT / "research/phase8_1"
TERMINAL = {"completed", "completed_partial", "failed", "cancelled", "expired"}


def checked(response, status=200):
    assert response.status_code == status, (
        f"{response.request.url.path}: HTTP {response.status_code}"
    )
    return response.json()


async def accounts(client, settings):
    if FIXTURE.exists():
        data = json.loads(FIXTURE.read_text(encoding="utf-8"))
    else:
        data = {"project_ref": "kwkyzvpiuqieoyxiinxe", "accounts": []}
        for label in ["a", "b"]:
            account = {
                "email": f"phase4-{label}-{uuid4().hex[:12]}@example.test",
                "password": secrets.token_urlsafe(24) + "!Aa9",
            }
            response = await client.post(
                settings.supabase_url + "/auth/v1/admin/users",
                headers={"apikey": settings.supabase_secret_key.get_secret_value()},
                json={**account, "email_confirm": True},
            )
            assert response.status_code in {200, 201}, (
                "Reserved account creation failed"
            )
            account["id"] = response.json()["id"]
            data["accounts"].append(account)
            FIXTURE.write_text(json.dumps(data), encoding="utf-8")
    assert data["project_ref"] == "kwkyzvpiuqieoyxiinxe" and len(data["accounts"]) == 2
    headers = []
    for account in data["accounts"]:
        assert account["email"].startswith("phase4-") and account["email"].endswith(
            "@example.test"
        )
        token = checked(
            await client.post(
                settings.supabase_url + "/auth/v1/token?grant_type=password",
                headers={
                    "apikey": settings.supabase_publishable_key.get_secret_value()
                },
                json={"email": account["email"], "password": account["password"]},
            )
        )
        headers.append({"Authorization": "Bearer " + token["access_token"]})
    return data, headers


async def wait(client, base, header, job, timeout=240):
    start = time.monotonic()
    seen = set()
    while time.monotonic() - start < timeout:
        response = await client.get(base + "/api/v1/jobs/" + job, headers=header)
        if response.status_code == 429:
            await asyncio.sleep(5)
            continue
        row = checked(response)
        seen.add(row["state"])
        if row["state"] in TERMINAL:
            return row, sorted(seen)
        await asyncio.sleep(3)
    raise AssertionError(
        "Job did not reach a terminal state within the bounded deadline"
    )


async def live(base):
    settings = Settings()
    checks = []
    async with httpx.AsyncClient(timeout=60, trust_env=False) as client:
        _, auth = await accounts(client, settings)
        ready = checked(await client.get(base + "/api/v1/ready"))
        assert ready["ready"]
        assert (await client.get(base + "/api/v1/jobs")).status_code == 401
        assert (
            await client.get(base + "/api/v1/admin/overview", headers=auth[0])
        ).status_code == 403
        checks.append({"check": "real_auth_readiness_admin_denial", "passed": True})
        model = checked(await client.get(base + "/api/v1/ml/status"))
        assert model["available"] and model["model_version"] == "synthetic-naming-v1"
        cases = [
            (
                "manual",
                {
                    "packages": [
                        {
                            "ecosystem": "npm",
                            "name": "@types/is-number",
                            "version": "3.0.0",
                        }
                    ]
                },
            ),
            (
                "manifest",
                {"manifest_type": "requirements.txt", "content": "requests==2.32.3"},
            ),
            (
                "project",
                {"files": [{"path": "app.py", "content": "import requests\n"}]},
            ),
        ]
        reports = []
        for kind, payload in cases:
            key = {**auth[0], "Idempotency-Key": str(uuid4())}
            job = checked(
                await client.post(
                    base + "/api/v1/jobs/" + kind, headers=key, json=payload
                ),
                202,
            )
            duplicate = checked(
                await client.post(
                    base + "/api/v1/jobs/" + kind, headers=key, json=payload
                ),
                202,
            )
            assert duplicate["id"] == job["id"]
            assert (
                await client.get(base + "/api/v1/jobs/" + job["id"], headers=auth[1])
            ).status_code == 404
            final, seen = await wait(client, base, auth[0], job["id"])
            assert final["state"] in {"completed", "completed_partial"}, final.get(
                "error_code"
            )
            report = checked(
                await client.get(
                    base + "/api/v1/scans/" + final["report_id"], headers=auth[0]
                )
            )
            assert report["scan_id"] == job["id"] and report["retrieved_from_history"]
            reports.append(final["report_id"])
            assert (
                await client.get(
                    base + "/api/v1/scans/" + final["report_id"], headers=auth[1]
                )
            ).status_code == 404
            checks.append(
                {
                    "check": kind + "_celery_idempotency_owner_isolation",
                    "passed": True,
                    "job_id": job["id"],
                    "terminal": final["state"],
                    "observed": seen,
                    "result_present": bool(report),
                }
            )
        for kind in ["sbom", "explain"]:
            job = checked(
                await client.post(
                    base + "/api/v1/jobs/artifacts/" + kind,
                    headers=auth[0],
                    json={"report_id": reports[0], "result_index": 0},
                ),
                202,
            )
            final, _ = await wait(client, base, auth[0], job["id"])
            assert final["state"] == "completed", final.get("error_code")
            data = checked(
                await client.get(
                    base + "/api/v1/jobs/" + job["id"] + "/result", headers=auth[0]
                )
            )
            if kind == "explain":
                assert data["assessment"]["shap"]["additivity_error"] < 1e-5
                assert data["original_report_changed"] is False
            checks.append(
                {"check": "queued_" + kind, "passed": True, "job_id": job["id"]}
            )
        graph = checked(
            await client.get(
                base + "/api/v1/scans/" + reports[-1] + "/graph", headers=auth[0]
            )
        )
        assert graph["nodes"]
        checks.append({"check": "stored_project_graph", "passed": True})
    return {
        "scope": "actual Docker, Auth, Postgres, Redis, Celery and public registries",
        "checks": checks,
    }


async def load(base, concurrency):
    settings = Settings()
    assert (
        psutil.virtual_memory().available >= (1.5 if concurrency == 25 else 1) * 1024**3
    ), "Insufficient available RAM for this controlled run"
    timings, statuses, jobs = [], Counter(), []
    samples = []
    stop = asyncio.Event()

    async def sample():
        while not stop.is_set():
            raw = await asyncio.to_thread(
                subprocess.run,
                ["docker", "stats", "--no-stream", "--format", "{{json .}}"],
                capture_output=True,
                text=True,
            )
            samples.append(
                {
                    "elapsed_seconds": time.monotonic() - sampling_started,
                    "host_available_bytes": psutil.virtual_memory().available,
                    "containers": [
                        json.loads(line)
                        for line in raw.stdout.splitlines()
                        if line.strip()
                    ],
                }
            )
            try:
                await asyncio.wait_for(stop.wait(), timeout=2)
            except TimeoutError:
                pass

    async def cache_counters(client):
        password = (
            (settings.job_input_dir.parent / "infra-secrets/prometheus_password")
            .read_text()
            .strip()
        )
        values = {}
        for outcome in ["hit", "miss"]:
            response = await client.get(
                "http://127.0.0.1:9090/api/v1/query",
                auth=("deptrust", password),
                params={
                    "query": 'sum(deptrust_cache_total{outcome="' + outcome + '"})'
                },
            )
            data = checked(response)["data"]["result"]
            values[outcome] = float(data[0]["value"][1]) if data else 0
        return values

    sampling_started = time.monotonic()
    sampler = asyncio.create_task(sample())
    async with httpx.AsyncClient(timeout=60, trust_env=False) as client:
        _, auth = await accounts(client, settings)
        before_cache = await cache_counters(client)
        started = time.monotonic()

        async def submit(index):
            start = time.monotonic()
            response = await client.post(
                base + "/api/v1/jobs/manual",
                headers=auth[index % 2],
                json={
                    "packages": [
                        {"ecosystem": "npm", "name": "react", "version": "18.2.0"}
                    ],
                    "scan_name": "Phase8.1 controlled load",
                },
            )
            timings.append(time.monotonic() - start)
            statuses[str(response.status_code)] += 1
            if response.status_code == 202:
                jobs.append((response.json()["id"], auth[index % 2]))
            else:
                assert response.status_code == 429, (
                    f"Unexpected submission status {response.status_code}"
                )

        await asyncio.gather(*(submit(i) for i in range(concurrency)))
        admission_seconds = time.monotonic() - started
        finals = await asyncio.gather(
            *(wait(client, base, header, job) for job, header in jobs)
        )
        counts = Counter(row["state"] for row, _ in finals)
        assert sum(counts.values()) == len(jobs)
        assert not counts["failed"] and not counts["expired"]
        ordered = sorted(timings)
        # Allow one full actual Prometheus scrape so counter deltas include this run.
        await asyncio.sleep(16)
        after_cache = await cache_counters(client)
        stop.set()
        await sampler
        hit = max(0, after_cache["hit"] - before_cache["hit"])
        miss = max(0, after_cache["miss"] - before_cache["miss"])

        def seconds(row, end, start):
            return (
                datetime.fromisoformat(row[end]) - datetime.fromisoformat(row[start])
            ).total_seconds()

        queue_wait = [seconds(row, "started_at", "created_at") for row, _ in finals]
        completion = [seconds(row, "completed_at", "created_at") for row, _ in finals]
        return {
            "scope": "real Auth/PG/Redis/Celery; explicit synthetic public upstream fixture",
            "concurrent_clients": concurrency,
            "distinct_accounts": 2,
            "submission_requests": len(timings),
            "statuses": dict(statuses),
            "admission_seconds": admission_seconds,
            "submission_rps": len(timings) / admission_seconds,
            "median_seconds": statistics.median(timings),
            "p95_seconds": ordered[
                max(0, __import__("math").ceil(0.95 * len(ordered)) - 1)
            ],
            "accepted": len(jobs),
            "terminal": dict(counts),
            "pending_retry": 0,
            "queue_wait_seconds": queue_wait,
            "job_completion_seconds": completion,
            "public_cache_hit_delta": hit,
            "public_cache_miss_delta": miss,
            "public_cache_hit_ratio": hit / (hit + miss) if hit + miss else None,
            "resource_samples": samples,
            "total_seconds": time.monotonic() - started,
            "job_ids": [j for j, _ in jobs],
            "production_capacity_claim": False,
        }


async def extended(base):
    import io
    import zipfile

    checks = []
    async with httpx.AsyncClient(timeout=60, trust_env=False) as client:
        _, auth = await accounts(client, Settings())
        baseline = json.loads((OUTPUT / "live.json").read_text())
        for entry in baseline["checks"]:
            if "_celery_idempotency" in entry["check"]:
                job = checked(
                    await client.get(
                        base + "/api/v1/jobs/" + entry["job_id"], headers=auth[0]
                    )
                )
                report = checked(
                    await client.get(
                        base + "/api/v1/scans/" + job["report_id"], headers=auth[0]
                    )
                )
                assert (
                    report["scan_id"] == job["id"] and report["retrieved_from_history"]
                )
                checks.append(
                    {"check": entry["check"] + "_stored_report", "passed": True}
                )
        blob = io.BytesIO()
        with zipfile.ZipFile(blob, "w") as archive:
            archive.writestr("package.json", '{"dependencies":{"is-number":"7.0.0"}}')
            archive.writestr("index.js", 'const n = require("is-number");')
        cases = [
            (
                "manifest-upload",
                {
                    "data": {"manifest_type": "package.json"},
                    "files": {
                        "file": (
                            "package.json",
                            b'{"dependencies":{"is-number":"7.0.0"}}',
                            "application/json",
                        )
                    },
                },
            ),
            (
                "uploads",
                {
                    "files": [
                        ("files", ("fixture.zip", blob.getvalue(), "application/zip"))
                    ]
                },
            ),
            ("github", {"json": {"url": "https://github.com/jonschlinkert/is-number"}}),
        ]
        for kind, options in cases:
            job = checked(
                await client.post(
                    base + "/api/v1/jobs/" + kind, headers=auth[0], **options
                ),
                202,
            )
            async with client.stream(
                "GET", base + "/api/v1/jobs/" + job["id"] + "/events", headers=auth[0]
            ) as stream:
                assert stream.status_code == 200
                async for line in stream.aiter_lines():
                    if line.startswith("data: "):
                        event = json.loads(line[6:])
                        assert event["id"] == job["id"]
                        revision = event["version"]
                        break
            # A fresh authenticated SSE stream supplies an authoritative snapshot.
            async with client.stream(
                "GET",
                base + "/api/v1/jobs/" + job["id"] + "/events",
                headers={**auth[0], "Last-Event-ID": str(revision)},
            ) as stream:
                assert stream.status_code == 200
                async for line in stream.aiter_lines():
                    if line.startswith("data: "):
                        assert json.loads(line[6:])["version"] >= revision
                        break
            final, seen = await wait(client, base, auth[0], job["id"])
            assert final["state"] in {"completed", "completed_partial"}, final.get(
                "error_code"
            )
            report = checked(
                await client.get(
                    base + "/api/v1/scans/" + final["report_id"], headers=auth[0]
                )
            )
            assert report["retrieved_from_history"]
            checks.append(
                {
                    "check": kind + "_real_processing_sse_reconnect_poll_report",
                    "passed": True,
                    "job_id": job["id"],
                    "observed": seen,
                    "terminal": final["state"],
                    "partial_failure": report["partial_failure"],
                }
            )
    return {
        "scope": "real Docker/Auth/PG/Redis/Celery, actual registry and GitHub APIs",
        "checks": checks,
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["prepare", "live", "extended", "load"])
    parser.add_argument("--base", default="http://127.0.0.1:8000")
    parser.add_argument("--concurrency", type=int, choices=[1, 5, 10, 25], default=1)
    args = parser.parse_args()
    OUTPUT.mkdir(exist_ok=True)
    if args.action == "prepare":

        async def prepare():
            async with httpx.AsyncClient(timeout=30, trust_env=False) as client:
                await accounts(client, Settings())
            return {
                "prepared": True,
                "reserved_accounts": 2,
                "credentials_printed": False,
            }

        result = asyncio.run(prepare())
    else:
        if args.action == "load":
            result = asyncio.run(load(args.base, args.concurrency))
        else:
            result = asyncio.run(
                live(args.base) if args.action == "live" else extended(args.base)
            )
    suffix = str(args.concurrency) if args.action == "load" else args.action
    (OUTPUT / (suffix + ".json")).write_text(
        json.dumps(result, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps(result, indent=2))
