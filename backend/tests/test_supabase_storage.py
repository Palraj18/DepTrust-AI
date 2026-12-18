import hashlib
import json
from types import SimpleNamespace
from datetime import UTC, datetime, timedelta
from uuid import UUID

import httpx
import pytest

from backend.app.config import Settings
from backend.app.errors import InputError
from backend.app.jobs.supabase_storage import SupabaseInputStore
from backend.app.jobs.inline import serve as serve_inline


OWNER = "11111111-1111-4111-8111-111111111111"


def settings():
    return Settings(
        _env_file=None,
        job_input_backend="supabase_storage",
        supabase_secret_key="sb_secret_fixture-only",
    )


def test_supabase_input_store_round_trip_and_delete():
    saved = {}
    created = datetime.now(UTC).isoformat()

    def response(request):
        if request.method == "POST" and request.url.path.endswith("/object/list/deptrust-job-inputs"):
            return httpx.Response(200, json=[])
        if request.method == "POST" and "/object/deptrust-job-inputs/" in request.url.path:
            saved[request.url.path] = request.content
            assert request.headers["content-type"] == "application/json"
            assert request.headers["authorization"].startswith("Bearer sb_secret_")
            return httpx.Response(200, json={"Key": request.url.path})
        if request.method == "GET" and "/object/info/deptrust-job-inputs/" in request.url.path:
            return httpx.Response(200, json={"created_at": created})
        if request.method == "GET" and "/object/deptrust-job-inputs/" in request.url.path:
            return httpx.Response(200, content=next(iter(saved.values())))
        if request.method == "POST" and request.url.path.endswith("/object/deptrust-job-inputs"):
            return httpx.Response(200, json={"message": "ok"})
        raise AssertionError((request.method, request.url.path))

    store = SupabaseInputStore(settings(), transport=httpx.MockTransport(response))
    payload = {"content": "synthetic input", "kind": "manifest"}
    try:
        ref, digest = store.put(OWNER, payload)
        assert UUID(ref)
        assert digest == hashlib.sha256(
            json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode()
        ).hexdigest()
        assert store.read(OWNER, ref, digest) == payload
        assert store.exists(OWNER, ref)
        store.delete(OWNER, ref)
    finally:
        store.close()


def test_supabase_input_store_rejects_expired_or_tampered_payload():
    old = (datetime.now(UTC) - timedelta(hours=2)).isoformat()

    def response(request):
        if request.method == "GET" and "/object/info/" in request.url.path:
            return httpx.Response(200, json={"created_at": old})
        raise AssertionError((request.method, request.url.path))

    store = SupabaseInputStore(settings(), transport=httpx.MockTransport(response))
    try:
        with pytest.raises(InputError) as expired:
            store.read(OWNER, "22222222-2222-4222-8222-222222222222", "0" * 64)
        assert expired.value.status == 410
    finally:
        store.close()


def test_inline_worker_profile_requires_private_durable_storage():
    with pytest.raises(ValueError):
        Settings(_env_file=None, inline_job_worker=True, jobs_enabled=True)
    configured = Settings(
        _env_file=None,
        inline_job_worker=True,
        jobs_enabled=True,
        job_input_backend="supabase_storage",
        supabase_secret_key="sb_secret_fixture-only",
    )
    assert configured.inline_job_worker and configured.jobs_enabled


def test_inline_worker_heartbeats_and_stops_cleanly(tmp_path):
    calls = []
    stop_file = tmp_path / "stop-worker"

    class Repository:
        async def command(self, operation, **kwargs):
            calls.append((operation, kwargs.get("data", {}).get("state")))
            return None

    class Jobs:
        repo = Repository()

        async def cleanup(self):
            stop_file.touch()

    app = SimpleNamespace(
        state=SimpleNamespace(
            settings=SimpleNamespace(
                job_stop_file=stop_file,
                job_poll_seconds=1,
            ),
            jobs=Jobs(),
        )
    )

    import asyncio

    asyncio.run(serve_inline(app))
    assert calls[0] == ("worker_heartbeat", "idle")
    assert any(operation == "claim" for operation, _ in calls)
    assert calls[-1] == ("worker_heartbeat", "stopped")
