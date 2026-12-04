"""Opt-in localhost-only controlled load server: synthetic identities, DB and public APIs.

No production setting selects this application. Actual parsers, job engine and frozen
Random Forest run; measurements do not establish Redis/Celery/Postgres capacity.
"""

import asyncio
from contextlib import asynccontextmanager
from datetime import datetime
from tempfile import TemporaryDirectory
from uuid import uuid4

import httpx

from backend.app.config import Settings
from backend.app.jobs.engine import run_claimed
from backend.app.main import create_app
from backend.tests.conftest import default_handler
from backend.tests.fakes import FakeHistory
from backend.tests.job_fakes import FakeJobs
from backend.tests.test_auth_database import SignedFixture

temporary = TemporaryDirectory(prefix="deptrust-load-")
history = FakeHistory()
repository = FakeJobs(history)
upstream_requests = 0
identity = SignedFixture()


def upstream(request):
    global upstream_requests
    upstream_requests += 1
    return default_handler(request)


app = create_app(
    Settings(
        _env_file=None,
        jobs_enabled=True,
        supabase_publishable_key="sb_publishable_fixture",
        supabase_secret_key="sb_secret_fixture",
        job_input_dir=temporary.name,
        max_retries=0,
        job_poll_seconds=1,
        scans_per_minute=300,  # Explicit test profile; native default30 remains intact.
    ),
    history_repository=history,
    job_repository=repository,
    transport=httpx.MockTransport(upstream),
    identity_transport=httpx.MockTransport(identity.identity_response),
)


@app.post("/__fixture__/identity")
async def fixture_identity():
    return {"token": identity.token(str(uuid4()))}


original_lifespan = app.router.lifespan_context


@asynccontextmanager
async def lifespan(application):
    async with original_lifespan(application):

        async def worker():
            while True:
                row = await repository.command(
                    "claim", data={"worker_id": "controlled-load"}
                )
                if row:
                    await run_claimed(application, row)
                else:
                    await asyncio.sleep(0.01)

        workers = [asyncio.create_task(worker()) for _ in range(2)]
        try:
            yield
        finally:
            for task in workers:
                task.cancel()
            await asyncio.gather(*workers, return_exceptions=True)
            temporary.cleanup()


app.router.lifespan_context = lifespan


@app.get("/__fixture__/measure")
async def measure():
    completed = [
        r
        for r in repository.rows.values()
        if r.get("completed_at") and r.get("started_at")
    ]
    waits = sorted(
        (
            datetime.fromisoformat(r["started_at"])
            - datetime.fromisoformat(r["created_at"])
        ).total_seconds()
        * 1000
        for r in completed
    )
    durations = sorted(
        (
            datetime.fromisoformat(r["completed_at"])
            - datetime.fromisoformat(r["started_at"])
        ).total_seconds()
        * 1000
        for r in completed
    )
    evidence = [
        e
        for row in history.rows.values()
        for item in row["report"].results
        for e in item.registry.evidence + item.vulnerabilities.evidence
    ]

    def summary(values):
        return {
            "n": len(values),
            "median_ms": values[len(values) // 2] if values else None,
            "p95_ms": values[min(len(values) - 1, int(len(values) * 0.95))]
            if values
            else None,
        }

    return {
        "temporary_input_dir": temporary.name,
        "upstream_requests": upstream_requests,
        "verified_auth_lookups": identity.auth_calls,
        "claimed_jobs": repository.claims,
        "claim_attempts": repository.claims,
        "job_states": {
            state: sum(r["state"] == state for r in repository.rows.values())
            for state in sorted({r["state"] for r in repository.rows.values()})
        },
        "failed_job_errors": {
            code: sum(
                r["state"] == "failed" and r.get("error_code") == code
                for r in repository.rows.values()
            )
            for code in {
                r.get("error_code")
                for r in repository.rows.values()
                if r["state"] == "failed"
            }
        },
        "saved_reports": len(history.rows),
        "pending_jobs": sum(
            r["state"] in {"queued", "running", "retrying"}
            for r in repository.rows.values()
        ),
        "queue_wait": summary(waits),
        "scan_completion": summary(durations),
        "transport_evidence_cached": sum(e.cached for e in evidence),
        "transport_evidence_total": len(evidence),
        "scope": "mock_DB_and_public_Auth_lookup_real_ES256_verifier_engine_and_frozen_ML",
    }
