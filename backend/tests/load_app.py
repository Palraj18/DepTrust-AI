"""Opt-in localhost-only controlled load server: synthetic identities, DB and public APIs.

No production setting selects this application. Actual parsers, job engine and frozen
Random Forest run; measurements do not establish Redis/Celery/Postgres capacity.
"""

import asyncio
from contextlib import asynccontextmanager
from tempfile import TemporaryDirectory
from uuid import UUID

import httpx
from fastapi import Request

from backend.app.auth import Identity, require_user
from backend.app.config import Settings
from backend.app.errors import InputError
from backend.app.jobs.engine import run_claimed
from backend.app.main import create_app
from backend.tests.conftest import default_handler
from backend.tests.fakes import FakeHistory
from backend.tests.job_fakes import FakeJobs

temporary = TemporaryDirectory(prefix="deptrust-load-")
history = FakeHistory()
repository = FakeJobs(history)
upstream_requests = 0


def upstream(request):
    global upstream_requests
    upstream_requests += 1
    return default_handler(request)


app = create_app(
    Settings(
        _env_file=None,
        jobs_enabled=True,
        job_input_dir=temporary.name,
        max_retries=0,
        job_poll_seconds=1,
    ),
    history_repository=history,
    job_repository=repository,
    transport=httpx.MockTransport(upstream),
)


async def fixture_user(request: Request):
    try:
        user = str(
            UUID(request.headers.get("Authorization", "").removeprefix("Bearer "))
        )
    except ValueError:
        raise InputError("Synthetic load identity required", status=401) from None
    return Identity(user, "load@example.test", "")


app.dependency_overrides[require_user] = fixture_user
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
    return {
        "upstream_requests": upstream_requests,
        "claimed_jobs": repository.claims,
        "saved_reports": len(history.rows),
        "pending_jobs": sum(
            r["state"] in {"queued", "running", "retrying"}
            for r in repository.rows.values()
        ),
        "scope": "synthetic_db_and_upstream_real_engine_and_frozen_ml",
    }
