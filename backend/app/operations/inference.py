"""Shared predictions only for registry-confirmed public identities; never source or SHAP."""

import hashlib
import json
from time import perf_counter

from pydantic import ValidationError
from redis.exceptions import RedisError
from starlette.concurrency import run_in_threadpool

from ..ml.routes import NamingOutput
from .metrics import CACHE, SERVICE, observe_ml


async def public_prediction(cache, model, item):
    start = perf_counter()
    dep = item.dependency
    identity = json.dumps(
        [model.metadata, dep.ecosystem.value, dep.name], sort_keys=True
    )
    key = (
        f"deptrust:ml:v1:{cache.generation if cache else 1}:"
        + hashlib.sha256(identity.encode()).hexdigest()
    )
    client = (
        cache.client
        if cache and cache.ttl > 0 and item.registry.state == "exists"
        else None
    )
    if client:
        try:
            raw = await client.get(key)
            if raw and len(raw) < 65536:
                value = NamingOutput.model_validate_json(raw).model_dump()
                if (
                    value["model_version"] == model.metadata.get("model_version")
                    and value["name"] == dep.name
                    and value["ecosystem"] == dep.ecosystem.value
                    and value["available"]
                    and value["shap"] is None
                ):
                    value["cache_hit"] = True
                    CACHE.labels(SERVICE, "ml_hit").inc()
                    observe_ml(
                        "inference",
                        perf_counter() - start,
                        value,
                        outcome="redis_cache",
                    )
                    return value
        except (RedisError, ValueError, TypeError, ValidationError):
            CACHE.labels(SERVICE, "unavailable").inc()
    try:
        value = await run_in_threadpool(
            model.predict, dep.ecosystem.value, dep.name, False
        )
    except Exception:
        observe_ml("inference", perf_counter() - start, outcome="error")
        raise
    observe_ml("inference", perf_counter() - start, value)
    if client and value.get("available") and value.get("shap") is None:
        try:
            raw = NamingOutput.model_validate(value).model_dump_json()
            if len(raw.encode()) < 65536:
                await client.set(key, raw, ex=min(cache.ttl, 3600))
        except (RedisError, ValueError, TypeError, ValidationError):
            CACHE.labels(SERVICE, "unavailable").inc()
    return value
