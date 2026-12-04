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


def test_storage_concurrent_submission_and_worker_deletion(tmp_path):
    from concurrent.futures import ThreadPoolExecutor

    store = InputStore(tmp_path / "inputs", total_bytes=4096)
    second_store = InputStore(tmp_path / "inputs", total_bytes=4096)

    def worker(index):
        owner = str(uuid4())
        current = store if index % 2 else second_store
        for _ in range(10):
            ref, digest = current.put(owner, {"fixture": index})
            assert current.read(owner, ref, digest)["fixture"] == index
            current.delete(owner, ref)
            assert not current.exists(owner, ref)

    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(worker, range(8)))
    assert not list(store.root.glob("*/*.json"))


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
        cache.client.values[cache.key("fixture")] = b"[]"
        assert await cache.get("fixture") is None
        cache.client.values[cache.key("fixture")] = (
            b'{"schema_version":1,"data":[],"size":1}'
        )
        assert await cache.get("fixture") is None
        result.evidence.verified_at = utcnow() + timedelta(minutes=1)
        await cache.put("fixture", result)
        assert await cache.get("fixture") is None
        cache.client.fail = True
        assert await cache.get("fixture") is None
        assert await cache.rate("user:submit", 1) is None

    asyncio.run(check())


def test_database_generation_clears_each_process_local_cache_even_without_redis(
    tmp_path,
):
    from backend.app.operations.invalidation import synchronize

    async def check():
        history = FakeHistory()
        repo = FakeJobs(history)
        apps = [
            create_app(
                Settings(_env_file=None),
                history_repository=history,
                job_repository=repo,
                transport=httpx.MockTransport(default_handler),
            )
            for _ in range(2)
        ]
        async with (
            apps[0].router.lifespan_context(apps[0]),
            apps[1].router.lifespan_context(apps[1]),
        ):
            for app in apps:
                local = app.state.scanner.osv.http.cache
                local.put("fixture", {"metadata": "old"}, 600, 20)
            previous_key = apps[0].state.public_cache.key("fixture")
            repo.cache_generation = 2
            for app in apps:
                await synchronize(app)
                assert app.state.public_cache.generation == 2
                assert (
                    not app.state.scanner.osv.http.cache.entries
                    and app.state.scanner.osv.http.cache.bytes == 0
                )
                assert await app.state.public_cache.invalidate() is False
            assert apps[0].state.public_cache.key("fixture") != previous_key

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


def test_model_versioned_cache_excludes_unverified_private_names():
    from backend.app.ml.lifecycle import get_active_model
    from backend.app.models import Ecosystem
    from backend.app.operations.inference import public_prediction

    async def check():
        cache = PublicCache("")
        cache.client = FakeRedis()
        model = get_active_model()
        item = SimpleNamespace(
            dependency=SimpleNamespace(ecosystem=Ecosystem.npm, name="react"),
            registry=SimpleNamespace(state="exists"),
        )
        first = await public_prediction(cache, model, item)
        assert first["model_version"] == "synthetic-naming-v1" and cache.client.values
        again = await public_prediction(cache, model, item)
        assert again["cache_hit"] and again["shap"] is None
        before = set(cache.client.values)
        item.registry.state = "unknown"
        item.dependency.name = "private-fixture-internal-component"
        await public_prediction(cache, model, item)
        assert set(cache.client.values) == before
        for key in before:
            cache.client.values[key] = b'{"available":true,"shap":{"forged":true}}'
        item.dependency.name = "react"
        item.registry.state = "exists"
        value = await public_prediction(cache, model, item)
        assert value["available"] and value.get("shap") is None

    asyncio.run(check())


def test_celery_json_only_at_least_once_delivery_configuration():
    from backend.app.jobs.tasks import celery_app, execute

    assert celery_app.conf.accept_content == ["json"]
    assert celery_app.conf.task_acks_late and celery_app.conf.task_reject_on_worker_lost
    assert celery_app.conf.worker_prefetch_multiplier == 1
    assert celery_app.conf.task_ignore_result and not celery_app.conf.result_backend
    with pytest.raises(ValueError):
        execute.run("../../untrusted-task")


def test_worker_timeout_is_bounded_and_remains_retryable(tmp_path, monkeypatch):
    from backend.app.jobs import engine

    async def check():
        history = FakeHistory()
        repo = FakeJobs(history)
        settings = Settings(
            _env_file=None, jobs_enabled=True, job_input_dir=tmp_path / "inputs"
        )
        settings.job_timeout_seconds = (
            0.01  # Explicit fault injection, never accepted by configuration.
        )
        app = create_app(
            settings,
            history_repository=history,
            job_repository=repo,
            transport=httpx.MockTransport(default_handler),
        )

        async def blocked(*args):
            await asyncio.sleep(10)

        monkeypatch.setattr(engine, "execute_input", blocked)
        async with app.router.lifespan_context(app):
            user = Identity(OWNER, "", "")
            row = await app.state.jobs.submit(user, "manual", {"packages": []}, uuid4())
            claim = await repo.command(
                "claim", job=row["id"], data={"worker_id": "timeout-fixture"}
            )
            await run_claimed(app, claim)
            final = repo.rows[row["id"]]
            assert (
                final["state"] == "retrying" and final["error_code"] == "scan_timeout"
            )
            assert not history.rows and app.state.jobs.inputs.exists(
                OWNER, claim["input_ref"]
            )

    asyncio.run(check())


def test_worker_resource_throttling_is_retryable_not_invalid_input(
    tmp_path, monkeypatch
):
    from backend.app.jobs import engine

    async def check():
        history = FakeHistory()
        repo = FakeJobs(history)
        app = create_app(
            Settings(
                _env_file=None, jobs_enabled=True, job_input_dir=tmp_path / "inputs"
            ),
            history_repository=history,
            job_repository=repo,
            transport=httpx.MockTransport(default_handler),
        )

        async def throttled(*args):
            raise InputError("Capacity reached", code="scan_rate_limited", status=429)

        monkeypatch.setattr(engine, "execute_input", throttled)
        async with app.router.lifespan_context(app):
            user = Identity(OWNER, "", "")
            row = await app.state.jobs.submit(user, "manual", {"packages": []}, uuid4())
            claim = await repo.command(
                "claim", job=row["id"], data={"worker_id": "capacity-fixture"}
            )
            await run_claimed(app, claim)
            final = repo.rows[row["id"]]
            assert (
                final["state"] == "retrying"
                and final["error_code"] == "resource_limited"
            )
            assert not history.rows and app.state.jobs.inputs.exists(
                OWNER, claim["input_ref"]
            )

    asyncio.run(check())


def test_github_caches_only_immutable_public_tree_and_preserves_evidence():
    import base64

    from backend.app.project.github import snapshot

    async def check():
        content = b"import requests"
        blob = hashlib.sha1(
            b"blob " + str(len(content)).encode() + b"\0" + content
        ).hexdigest()
        seen = []

        def handler(request):
            path = request.url.path
            seen.append(path)
            if path.endswith("/repos/test/repo"):
                data = {"private": False, "default_branch": "main"}
            elif "/commits/" in path:
                data = {"sha": "a" * 40, "commit": {"tree": {"sha": "b" * 40}}}
            elif "/git/trees/" in path:
                data = {
                    "tree": [
                        {
                            "path": "app.py",
                            "type": "blob",
                            "mode": "100644",
                            "sha": blob,
                            "size": len(content),
                        }
                    ]
                }
            else:
                data = {
                    "encoding": "base64",
                    "content": base64.b64encode(content).decode(),
                }
            return httpx.Response(200, json=data)

        cache = PublicCache("")
        cache.client = FakeRedis()
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            first = await snapshot(
                "https://github.com/test/repo",
                None,
                Settings(_env_file=None),
                client,
                cache=cache,
            )
            second = await snapshot(
                "https://github.com/test/repo",
                None,
                Settings(_env_file=None),
                client,
                cache=cache,
            )
        assert len(seen) == 7  # Fresh repo/commit/blob twice, immutable tree once.
        assert first[0] == second[0]
        assert second[1]["tree_metadata_evidence"]["cached"]
        assert (
            second[1]["tree_metadata_evidence"]["verified_at"]
            == first[1]["tree_metadata_evidence"]["verified_at"]
        )
        assert all(
            b"import requests" not in value for value in cache.client.values.values()
        )

    asyncio.run(check())
