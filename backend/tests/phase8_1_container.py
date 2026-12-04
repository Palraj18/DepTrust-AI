"""Explicit local test entrypoint: synthetic public upstreams, REAL Auth/PG/Redis.

Never selected by application settings or reachable through a runtime endpoint.
Use only with infra/compose.integration.yml and reserved example.test accounts.
"""

import asyncio

import httpx
from fastapi import Request

from backend.app.auth import require_user
from backend.app.errors import InputError
from backend.app.main import create_app
from backend.tests.conftest import default_handler


def fixture_app():
    async def handler(request):
        if (
            request.url.host == "registry.npmjs.org"
            and "phase8-1-slow" in request.url.path
        ):
            await asyncio.sleep(15)
        return default_handler(request)

    application = create_app(transport=httpx.MockTransport(handler))

    async def fixture_user(request: Request):
        user = await require_user(request, None)
        if not user.email.startswith("phase4-") or not user.email.endswith(
            "@example.test"
        ):
            raise InputError("Reserved integration accounts only.", status=403)
        return user

    application.dependency_overrides[require_user] = fixture_user
    return application


app = fixture_app()


if __name__ == "__main__":
    from backend.app.jobs import tasks

    tasks.create_job_app = fixture_app
    tasks.celery_app.worker_main(
        [
            "worker",
            "--pool=solo",
            "--concurrency=1",
            "--loglevel=WARNING",
            "--without-gossip",
            "--without-mingle",
        ]
    )
