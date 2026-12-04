"""Phase 8 bounded-storage, cache-outage and real-engine regressions."""

import asyncio
import hashlib
import json
import os
import time
from datetime import timedelta
from types import SimpleNamespace
from uuid import uuid4

import httpx
import pytest
import yaml

from backend.app.auth import Identity, require_user
from backend.app.config import ROOT, Settings
from backend.app.errors import InputError
from backend.app.jobs.engine import run_claimed
from backend.app.jobs.storage import InputStore
from backend.app.main import create_app
from backend.app.models import Evidence, utcnow
from backend.app.operations.cache import PublicCache
from backend.app.upstream import JsonResult
from backend.tests.conftest import default_handler
from backend.tests.fakes import FakeHistory
from backend.tests.job_fakes import FakeJobs, FakeRedis

OWNER = str(uuid4())


def test_private_inputs_hash_owner_cleanup_and_uuid_boundary(tmp_path):
    store = InputStore(tmp_path / "inputs")
    ref, digest = store.put(OWNER, {"code": "secret fixture", "x": 1})
    assert store.read(OWNER, ref, digest)["x"] == 1
    assert hashlib.sha256(store.path(OWNER, ref).read_bytes()).hexdigest() == digest
    assert not store.exists(str(uuid4()), ref)
    with pytest.raises(ValueError):
        store.path("../escape", ref)
    with pytest.raises(InputError):
        store.read(OWNER, ref, "0" * 64)
    path = store.path(OWNER, ref)
    os.utime(path, (time.time() - 4000,) * 2)
    with pytest.raises(InputError) as exc:
        store.read(OWNER, ref, digest)
    assert exc.value.status == 410
    assert store.cleanup_expired() == 1 and not path.exists()


def test_storage_quota_and_tampering_fail_without_overwrite(tmp_path):
    store = InputStore(tmp_path / "inputs", total_bytes=30)
    ref, digest = store.put(OWNER, {"x": 1})
    with pytest.raises(InputError) as exc:
        store.put(OWNER, {"x": "x" * 30})
    assert exc.value.status == 429
    assert store.read(OWNER, ref, digest) == {"x": 1}
    store.path(OWNER, ref).write_bytes(b'{"x":2}')
    with pytest.raises(InputError):
        store.read(OWNER, ref, digest)


def test_junction_boundary(tmp_path, monkeypatch):
    store = InputStore(tmp_path / "inputs")
    from backend.app.jobs import storage

    monkeypatch.setattr(storage, "is_link", lambda p: p.name == OWNER)
    with pytest.raises(InputError):
        store.path(OWNER, str(uuid4()))


@pytest.mark.parametrize(
    "error,expected",
    [(None, 600), ("not_found", 30), ("timeout", None), ("http_error", None)],
)
def test_cache_ttl_errors_and_original_evidence(error, expected):
    async def check():
        cache = PublicCache("", ttl=600)
        cache.client = FakeRedis()
        evidence = Evidence(
            source="npm",
            source_url="https://registry.npmjs.org/react",
            verified_at=utcnow() - timedelta(seconds=2),
        )
        result = JsonResult(
            {"name": "react"} if error is None else None, evidence, error, 12
        )
        await cache.put("fixture", result)
        assert cache.client.ttls.get(cache.key("fixture")) == expected
        hit = await cache.get("fixture")
        if expected:
            assert (
                hit.evidence.cached and hit.evidence.verified_at == evidence.verified_at
            )
            assert hit.error == error and hit.evidence.cache_age_seconds >= 2
        else:
            assert hit is None

    asyncio.run(check())


def test_cache_disabled_malformed_future_and_outage():
    async def check():
        cache = PublicCache("", ttl=0)
        cache.client = FakeRedis()
        result = JsonResult(
            {}, Evidence(source="npm", source_url="https://registry.npmjs.org/react")
        )
        await cache.put("fixture", result)
        assert not cache.client.values
        cache.ttl = 600
        cache.client.values[cache.key("fixture")] = b"broken"
        assert await cache.get("fixture") is None
        result.evidence.verified_at = utcnow() + timedelta(minutes=1)
        await cache.put("fixture", result)
        assert await cache.get("fixture") is None
        cache.client.fail = True
        assert await cache.get("fixture") is None
        assert await cache.rate("user:submit", 1) is None

    asyncio.run(check())


def test_singleflight_bounded_map_and_invalidation():
    async def check():
        cache = PublicCache("")
        cache.client = FakeRedis()
        maximum = active = 0

        async def one():
            nonlocal active, maximum
            async with cache.singleflight("same"):
                active += 1
                maximum = max(maximum, active)
                await asyncio.sleep(0.001)
                active -= 1

        await asyncio.gather(*(one() for _ in range(20)))
        assert maximum == 1 and not cache.local_locks
        cache.client.values.update(
            {"deptrust:public:v1:x": b"x", "deptrust:ml:v1:y": b"y", "unrelated": b"z"}
        )
        await cache.invalidate()
        assert cache.client.values == {"unrelated": b"z"}

    asyncio.run(check())


@pytest.mark.parametrize("action", ["finish", "cancel", "stale", "outage"])
def test_api_and_worker_real_engine_private_fences(tmp_path, action):
    async def check():
        history = FakeHistory()
        repo = FakeJobs(history)
        settings = Settings(
            _env_file=None,
            jobs_enabled=True,
            job_input_dir=tmp_path / "inputs",
            max_retries=0,
        )
        app = create_app(
            settings,
            history_repository=history,
            job_repository=repo,
            transport=httpx.MockTransport(default_handler),
        )
        user = Identity(OWNER, "fixture@example.test", "")
        app.dependency_overrides[require_user] = lambda: user
        async with (
            app.router.lifespan_context(app),
            httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app), base_url="http://127.0.0.1:8000"
            ) as client,
        ):
            key = str(uuid4())
            payload = {
                "packages": [
                    {"name": "react", "ecosystem": "npm", "version": "18.2.0"}
                ],
                "strategy": "hybrid",
            }
            response = await client.post(
                "/api/v1/jobs/manual", json=payload, headers={"Idempotency-Key": key}
            )
            assert response.status_code == 202
            row = response.json()
            assert not {"input_ref", "input_sha256", "lease_token"} & row.keys()
            duplicate = await client.post(
                "/api/v1/jobs/manual", json=payload, headers={"Idempotency-Key": key}
            )
            assert duplicate.json()["id"] == row["id"]
            claimed = await repo.command(
                "claim", job=row["id"], data={"worker_id": "test-worker"}
            )
            if action == "cancel":
                await repo.command("cancel", OWNER, row["id"])
            elif action == "stale":
                repo.rows[row["id"]]["lease_token"] = str(uuid4())
            elif action == "outage":
                repo.fail = True
                with pytest.raises(InputError):
                    await run_claimed(app, claimed)
                assert not history.rows
                return
            await run_claimed(app, claimed)
            assert len(history.rows) == (1 if action == "finish" else 0)
            if action == "finish":
                assert (
                    history.rows[row["id"]]["report"].results[0].ml["model_version"]
                    == "synthetic-naming-v1"
                )
                again = await repo.command(
                    "finish", job=row["id"], data={"lease": claimed["lease_token"]}
                )
                assert again["fenced"] and len(history.rows) == 1

    asyncio.run(check())


def test_distributed_admission_releases_after_exception():
    from backend.app.operations.admission import scan_user

    async def check():
        repo = FakeJobs(FakeHistory())
        request = SimpleNamespace(
            app=SimpleNamespace(state=SimpleNamespace(access_repo=repo))
        )
        user = Identity(OWNER, "", "")
        dependency = scan_user(request, user)
        assert await anext(dependency) == user
        blocked = scan_user(request, user)
        with pytest.raises(InputError) as exc:
            await anext(blocked)
        assert exc.value.status == 429
        await dependency.aclose()
        assert not repo.slots

    asyncio.run(check())


def test_container_configuration_secrets_and_resource_boundaries():
    config = yaml.safe_load((ROOT / "compose.yml").read_text())
    assert "postgres" not in config["services"]
    for name, service in config["services"].items():
        assert service["mem_limit"] and service["cpus"] and service["pids_limit"]
        assert service["cap_drop"] == ["ALL"]
        assert not any(
            "sb_secret_" in str(v) for v in service.get("environment", {}).values()
        )
        assert not service.get("privileged")
        if name.startswith("redis"):
            assert not service.get("ports")
    assert config["services"]["grafana"]["profiles"] == ["monitoring"]
    for filename in (ROOT / "infra/grafana/dashboards").glob("*.json"):
        assert json.loads(filename.read_text())["panels"]
