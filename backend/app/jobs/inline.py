"""Single-process native job poller for platforms that provide one web instance."""

import asyncio
import logging
from time import monotonic
from uuid import uuid4

logger = logging.getLogger("deptrust")


async def serve(app):
    from .engine import run_claimed

    settings = app.state.settings
    worker = "inline-" + uuid4().hex[:12]
    cleanup_at = 0.0
    try:
        while not settings.job_stop_file.exists():
            try:
                await app.state.jobs.repo.command(
                    "worker_heartbeat", data={"worker_id": worker, "state": "idle"}
                )
                if monotonic() >= cleanup_at:
                    await app.state.jobs.cleanup()
                    cleanup_at = monotonic() + 300
                row = await app.state.jobs.repo.command(
                    "claim", data={"worker_id": worker}
                )
                if row:
                    await run_claimed(app, row)
                if asyncio.current_task().cancelling():
                    break
            except asyncio.CancelledError:
                raise
            except Exception as exc:  # no connection URL or request data in logs
                logger.warning(
                    "inline_worker_iteration_failed",
                    extra={"error_type": type(exc).__name__},
                )
            await asyncio.sleep(settings.job_poll_seconds)
    finally:
        try:
            await app.state.jobs.repo.command(
                "worker_heartbeat", data={"worker_id": worker, "state": "stopped"}
            )
        except Exception as exc:  # best-effort heartbeat during process shutdown
            logger.warning(
                "inline_worker_shutdown_unconfirmed",
                extra={"error_type": type(exc).__name__},
            )
