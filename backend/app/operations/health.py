"""Memoized bounded readiness probes. Never returns connection URLs or secrets."""

import asyncio
from time import monotonic

import httpx
from redis.asyncio import Redis
from redis.exceptions import RedisError

from ..errors import InputError
from ..ml.lifecycle import get_active_model


async def readiness(app):
    if not hasattr(app.state, "readiness_lock"):
        app.state.readiness_lock = asyncio.Lock()
    async with app.state.readiness_lock:
        old = getattr(app.state, "readiness_snapshot", None)
        if old and monotonic() - old[0] < 10:
            return old[1]
        settings = app.state.settings
        database = False
        worker = False
        broker = None
        try:
            if app.state.jobs:
                data = await app.state.jobs.repo.command("statistics")
                database = True
                worker = data["available_workers"] > 0
            elif settings.supabase_secret_key.get_secret_value():
                async with httpx.AsyncClient(timeout=3, trust_env=False) as client:
                    response = await client.get(
                        settings.supabase_url + "/rest/v1/scan_reports",
                        params={"select": "id", "limit": 0},
                        headers={
                            "apikey": settings.supabase_secret_key.get_secret_value()
                        },
                    )
                    database = response.is_success
        except (InputError, httpx.HTTPError, ValueError, KeyError):
            database = False
        cache = await app.state.public_cache.ping()
        if settings.job_backend == "celery":
            try:
                async with Redis.from_url(
                    settings.redis_broker_url.get_secret_value(),
                    socket_timeout=1,
                    socket_connect_timeout=1,
                ) as client:
                    broker = bool(await client.ping())
            except (RedisError, ValueError):
                broker = False
        model = bool(get_active_model().status().get("available"))
        data = {
            "ready": database
            and model
            and (not settings.jobs_enabled or worker)
            and broker is not False,
            "database": database,
            "model": model,
            "worker": worker,
            "cache": cache,
            "cache_optional": True,
            "broker": broker,
        }
        app.state.readiness_snapshot = (monotonic(), data)
        return data
