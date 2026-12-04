"""Linux Celery: JSON job UUIDs only, no result backend or public task endpoint."""

import asyncio
import logging
import threading
from uuid import UUID, uuid4

import httpx
from celery import Celery, signals

from ..config import Settings
from ..errors import InputError

settings = Settings()
WORKER_ID = "celery-" + uuid4().hex[:12]
_shutdown = threading.Event()
_busy = threading.Event()
celery_app = Celery(
    "deptrust",
    broker=settings.redis_broker_url.get_secret_value() or "redis://127.0.0.1:6379/0",
)
celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    task_ignore_result=True,
    worker_prefetch_multiplier=1,
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    broker_transport_options={"visibility_timeout": 300},
    broker_connection_timeout=2,
    broker_connection_retry_on_startup=True,
    task_send_sent_event=False,
    worker_send_task_events=False,
    task_default_queue="deptrust-scans",
    worker_hijack_root_logger=False,
)


def create_job_app():
    from ..main import create_app

    return create_app()


@celery_app.task(name="deptrust.execute", acks_late=True, ignore_result=True)
def execute(job_id):
    job_id = str(UUID(job_id))

    async def run():
        from .engine import run_claimed

        app = create_job_app()
        async with app.router.lifespan_context(app):
            row = await app.state.jobs.repo.command(
                "claim", job=job_id, data={"worker_id": WORKER_ID}
            )
            if row:
                await run_claimed(app, row)

    _busy.set()
    try:
        asyncio.run(run())
    finally:
        _busy.clear()


@signals.worker_ready.connect
def ready_worker(**kwargs):
    from ..operations.worker_metrics import start

    start(settings)

    def heartbeat():
        from .repository import JobRepository

        async def monitor():
            async with httpx.AsyncClient(timeout=10, trust_env=False) as client:
                repo = JobRepository(client, settings)
                while not _shutdown.is_set():
                    try:
                        await repo.command(
                            "worker_heartbeat",
                            data={
                                "worker_id": WORKER_ID,
                                "state": "busy" if _busy.is_set() else "idle",
                            },
                        )
                    except InputError:
                        logging.getLogger("deptrust").warning("worker_heartbeat_unavailable")
                    for _ in range(15):
                        if _shutdown.is_set():
                            break
                        await asyncio.sleep(1)
                try:
                    await repo.command(
                        "worker_heartbeat",
                        data={"worker_id": WORKER_ID, "state": "stopped"},
                    )
                except InputError:
                    logging.getLogger("deptrust").warning("worker_shutdown_heartbeat_unavailable")

        asyncio.run(monitor())

    threading.Thread(target=heartbeat, daemon=True, name="celery-heartbeat").start()


@signals.worker_shutdown.connect
def shutdown_worker(**kwargs):
    _shutdown.set()
