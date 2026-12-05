"""Focused checks for fresh/cache/error telemetry without touching model artifacts."""

import asyncio
from types import SimpleNamespace

import pytest

from backend.app.ml.routes import NamingInput, assess
from backend.app.operations.cache import PublicCache
from backend.app.operations.inference import public_prediction
from backend.app.operations.metrics import ML_REQUESTS, SERVICE
from backend.tests.test_phase8 import FakeRedis


def result(**extra):
    return {
        "schema_version": 1,
        "available": True,
        "state": "no_naming_indicator",
        "model_version": "fixture-v1",
        "target": "synthetic naming",
        "experimental": True,
        "interpretation": "Fixture output",
        "name": "react",
        "ecosystem": "npm",
        "cache_hit": False,
        **extra,
    }


def count(operation, outcome):
    return ML_REQUESTS.labels(SERVICE, operation, outcome)._value.get()


def test_redis_reuse_and_fresh_predictions_are_separate_observations():
    async def check():
        cache = PublicCache("")
        cache.client = FakeRedis()
        calls = []
        model = SimpleNamespace(
            metadata={"model_version": "fixture-v1"},
            predict=lambda *args: calls.append(args) or result(),
        )
        item = SimpleNamespace(
            dependency=SimpleNamespace(
                ecosystem=SimpleNamespace(value="npm"), name="react"
            ),
            registry=SimpleNamespace(state="exists"),
        )
        fresh, hit = count("inference", "computed"), count("inference", "redis_cache")
        await public_prediction(cache, model, item)
        value = await public_prediction(cache, model, item)
        assert len(calls) == 1 and value["cache_hit"]
        assert count("inference", "computed") == fresh + 1
        assert count("inference", "redis_cache") == hit + 1

    asyncio.run(check())


@pytest.mark.parametrize(
    "cache_hit,outcome", [(False, "computed"), (True, "memory_cache")]
)
def test_shap_call_classifies_real_model_cache_flag(cache_hit, outcome):
    async def check():
        before = count("shap", outcome)
        model = SimpleNamespace(predict=lambda *_: result(cache_hit=cache_hit))
        await assess(
            NamingInput(ecosystem="npm", name="react"),
            SimpleNamespace(user_id="metric-fixture"),
            True,
            lambda: model,
        )
        assert count("shap", outcome) == before + 1

    asyncio.run(check())


def test_failure_is_not_reported_as_a_fresh_success():
    async def check():
        def fail(*_):
            raise RuntimeError("synthetic failure")

        before = count("shap", "error")
        with pytest.raises(RuntimeError):
            await assess(
                NamingInput(ecosystem="npm", name="react"),
                SimpleNamespace(user_id="metric-fixture"),
                True,
                lambda: SimpleNamespace(predict=fail),
            )
        assert count("shap", "error") == before + 1

    asyncio.run(check())
