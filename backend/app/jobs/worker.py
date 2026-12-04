"""Supported native Windows durable polling worker. Celery delivery uses the same engine."""

import asyncio
import logging
import os
from uuid import uuid4

os.environ["DEPTRUST_SERVICE"] = "worker"


async def serve(once=False, job_id=None):
    from ..main import create_app
    from .engine import run_claimed

    app = create_app()
    worker = "native-" + uuid4().hex[:12]
    async with app.router.lifespan_context(app):
        if not app.state.settings.jobs_enabled:
            raise RuntimeError("Enable jobs after applying the migration.")
        if not once:
            from ..operations.worker_metrics import start

            start(app.state.settings)
        stop = app.state.settings.job_stop_file
        while not stop.exists():
            try:
                await app.state.jobs.cleanup()
                row = await app.state.jobs.repo.command(
                    "claim", job=job_id, data={"worker_id": worker}
                )
                if row:
                    await run_claimed(app, row)
                elif not once:
                    await asyncio.sleep(app.state.settings.job_poll_seconds)
                if once:
                    break
            except Exception as exc:
                logging.getLogger("deptrust").warning(
                    "worker_iteration_failed", extra={"error_type": type(exc).__name__}
                )
                if once:
                    raise
                await asyncio.sleep(10)
        await app.state.jobs.repo.command(
            "worker_heartbeat", data={"worker_id": worker, "state": "stopped"}
        )


if __name__ == "__main__":
    try:
        import argparse

        parser = argparse.ArgumentParser()
        parser.add_argument("--once", action="store_true")
        parser.add_argument("--job", type=lambda x: str(__import__("uuid").UUID(x)))
        args = parser.parse_args()
        asyncio.run(serve(args.once, args.job))
    except KeyboardInterrupt:
        pass
