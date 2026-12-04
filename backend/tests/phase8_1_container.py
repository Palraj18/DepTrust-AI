"""Explicit local test entrypoint: synthetic public upstreams, REAL Auth/PG/Redis.

Never selected by application settings or reachable through a runtime endpoint.
Use only with infra/compose.integration.yml and reserved example.test accounts.
"""

import httpx

from backend.app.main import create_app
from backend.tests.conftest import default_handler


def fixture_app():
    return create_app(transport=httpx.MockTransport(default_handler))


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
