"""Versioned, bounded, public-only Redis caching; fail to bounded local transport cache."""

import asyncio
import hashlib
import json
import secrets
from contextlib import asynccontextmanager

from redis.asyncio import Redis
from redis.exceptions import RedisError

from ..models import Evidence, utcnow
from ..upstream import JsonResult
from .metrics import CACHE, CACHE_GENERATION, SERVICE


class PublicCache:
    def __init__(self, url, ttl=21600):
        self.client = (
            Redis.from_url(
                url,
                decode_responses=False,
                socket_timeout=0.5,
                socket_connect_timeout=0.5,
                max_connections=8,
            )
            if url
            else None
        )
        self.ttl = ttl
        self.generation = 1
        CACHE_GENERATION.labels(SERVICE).set(0)
        self.local_locks = {}
        self.available = False

    def key(self, identity):
        return (
            f"deptrust:public:v1:{self.generation}:"
            + hashlib.sha256(identity.encode()).hexdigest()
        )

    async def get(self, identity):
        if self.client is None or self.ttl <= 0:
            return None
        try:
            raw = await self.client.get(self.key(identity))
            self.available = True
            if not raw:
                CACHE.labels(SERVICE, "miss").inc()
                return None
            if len(raw) > 1_048_576:
                raise ValueError()
            data = json.loads(raw)
            if (
                not isinstance(data, dict)
                or data.get("schema_version") != 1
                or not isinstance(data.get("data"), (dict, type(None)))
            ):
                raise ValueError()
            if type(data.get("size")) is not int or not 0 <= data["size"] <= 1_048_576:
                raise ValueError()
            e = Evidence.model_validate(data["evidence"])
            e.cached = True
            e.cache_age_seconds = (utcnow() - e.verified_at).total_seconds()
            if e.cache_age_seconds < 0 or e.cache_age_seconds > self.ttl:
                raise ValueError()
            result = JsonResult(data["data"], e, data.get("error"), data["size"])
            if result.error not in (None, "not_found"):
                raise ValueError()
            CACHE.labels(SERVICE, "hit").inc()
            return result
        except (RedisError, ValueError, KeyError, TypeError):
            self.available = False
            CACHE.labels(SERVICE, "unavailable").inc()
            return None

    async def put(self, identity, result):
        if (
            self.client is None
            or self.ttl <= 0
            or (not result.ok and result.error != "not_found")
        ):
            return
        raw = json.dumps(
            {
                "schema_version": 1,
                "data": result.data,
                "evidence": result.evidence.model_dump(mode="json"),
                "error": result.error,
                "size": result.size,
            }
        ).encode()
        if len(raw) > 1_048_576:
            return
        ttl = min(30, self.ttl) if result.error == "not_found" else self.ttl
        try:
            await self.client.set(self.key(identity), raw, ex=ttl)
            self.available = True
        except RedisError:
            self.available = False
            CACHE.labels(SERVICE, "unavailable").inc()

    @asynccontextmanager
    async def singleflight(self, identity):
        # Ref-counted local lock map is bounded by active HTTP admission.
        entry = self.local_locks.setdefault(identity, [asyncio.Lock(), 0])
        entry[1] += 1
        try:
            async with entry[0]:
                token = secrets.token_hex(16)
                owned = False
                key = self.key(identity) + ":lock"
                if self.client is not None:
                    try:
                        owned = bool(await self.client.set(key, token, nx=True, ex=10))
                        if not owned:
                            # Bounded by the Redis lease. Dead owners cannot block indefinitely.
                            for _ in range(100):
                                await asyncio.sleep(0.1)
                                if not await self.client.exists(key):
                                    break
                    except RedisError:
                        pass
                try:
                    yield
                finally:
                    if owned:
                        try:
                            await self.client.eval(
                                "if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('del',KEYS[1]) end return 0",
                                1,
                                key,
                                token,
                            )
                        except RedisError:
                            pass
        finally:
            entry[1] -= 1
            if entry[1] == 0:
                self.local_locks.pop(identity, None)

    async def rate(self, key, limit):
        if self.client is None:
            return None
        try:
            hits = await self.client.eval(
                "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return n",
                1,
                "deptrust:rate:v1:" + hashlib.sha256(key.encode()).hexdigest(),
            )
            return hits <= limit
        except RedisError:
            self.available = False
            return None

    async def invalidate(self):
        if self.client is None:
            return False
        try:
            async for key in self.client.scan_iter(
                match="deptrust:public:v1:*", count=100
            ):
                await self.client.delete(key)
            async for key in self.client.scan_iter(match="deptrust:ml:v1:*", count=100):
                await self.client.delete(key)
            return True
        except RedisError:
            self.available = False
            CACHE.labels(SERVICE, "unavailable").inc()
            return False

    async def ping(self):
        if self.client is None:
            return False
        try:
            self.available = bool(await self.client.ping())
        except RedisError:
            self.available = False
        return self.available

    async def close(self):
        if self.client is not None:
            await self.client.aclose()
