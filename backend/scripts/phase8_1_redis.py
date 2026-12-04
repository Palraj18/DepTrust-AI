"""Run inside the backend container against the actual private Redis services."""

import asyncio
import hashlib
import json
from uuid import uuid4

from redis.asyncio import Redis

from backend.app.config import Settings
from backend.app.models import Evidence
from backend.app.operations.cache import PublicCache
from backend.app.upstream import JsonResult


async def main():
    settings = Settings()
    cache = PublicCache(settings.redis_cache_url.get_secret_value(), ttl=1)
    second = PublicCache(settings.redis_cache_url.get_secret_value(), ttl=1)
    broker = Redis.from_url(settings.redis_broker_url.get_secret_value())
    identity = "phase8-1-probe:" + uuid4().hex
    rate_identity = "phase8-1-rate:" + uuid4().hex
    key = "deptrust:rate:v1:" + hashlib.sha256(rate_identity.encode()).hexdigest()
    checks = []
    try:
        assert await cache.ping() and await broker.ping()
        checks.append("authenticated_cache_and_broker_ping")
        assert await cache.get(identity) is None
        await cache.put(
            identity,
            JsonResult(
                {"fixture": True},
                Evidence(source="npm", source_url="https://registry.npmjs.org/react"),
                size=17,
            ),
        )
        hit = await second.get(identity)
        assert hit is not None and hit.data == {"fixture": True} and hit.evidence.cached
        assert 0 <= await cache.client.ttl(cache.key(identity)) <= 1
        checks.append("cross_client_miss_put_hit_ttl")
        await asyncio.sleep(1.2)
        assert await second.get(identity) is None
        checks.append("actual_expiration")
        cache.ttl = second.ttl = 10
        acquired = asyncio.Event()
        release = asyncio.Event()

        async def owner():
            async with cache.singleflight(identity):
                acquired.set()
                await release.wait()
                await cache.put(
                    identity,
                    JsonResult(
                        {"singleflight": True},
                        Evidence(
                            source="npm", source_url="https://registry.npmjs.org/react"
                        ),
                        size=23,
                    ),
                )

        async def follower():
            await acquired.wait()
            async with second.singleflight(identity):
                assert release.is_set()
                result = await second.get(identity)
                assert result is not None and result.data == {"singleflight": True}

        owning = asyncio.create_task(owner())
        following = asyncio.create_task(follower())
        await acquired.wait()
        await asyncio.sleep(0.2)
        assert not following.done()
        release.set()
        await asyncio.gather(owning, following)
        checks.append("cross_client_singleflight_waits_and_reuses_result")
        assert await cache.rate(rate_identity, 2) is True
        assert await second.rate(rate_identity, 2) is True
        assert await cache.rate(rate_identity, 2) is False
        assert 1 <= await cache.client.ttl(key) <= 60
        checks.append("distributed_atomic_rate_limit_and_expiry")
        assert (await broker.config_get("appendonly"))["appendonly"] == "yes"
        assert (await broker.config_get("maxmemory-policy"))[
            "maxmemory-policy"
        ] == "noeviction"
        checks.append("durable_broker_aof_noeviction")
        print(
            json.dumps({"actual_redis": True, "checks": checks, "passed": len(checks)})
        )
    finally:
        await cache.client.delete(cache.key(identity), key)
        await cache.close()
        await second.close()
        await broker.aclose()


if __name__ == "__main__":
    asyncio.run(main())
