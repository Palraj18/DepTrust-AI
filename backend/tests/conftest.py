import asyncio
import json
from contextlib import ExitStack
from datetime import timedelta

import httpx
import pytest

from backend.app.auth import Identity, require_user
from backend.app.config import Settings
from backend.app.main import create_app
from backend.app.models import utcnow
from backend.tests.fakes import FakeHistory


class ASGIClient:
    """Exercise real ASGI/lifespan with the existing HTTPX dependency.

    Starlette 1.10 deprecates its HTTPX TestClient integration. This explicit
    transport harness avoids relying on that deprecated integration or adding
    a second HTTP client solely for tests.
    """

    def __init__(self, app, *, peer="127.0.0.1"):
        self.app = app
        self.peer = peer

    async def _open(self):
        self.lifespan = self.app.router.lifespan_context(self.app)
        await self.lifespan.__aenter__()
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=self.app, client=(self.peer, 50000)),
            base_url="http://127.0.0.1:8000",
        )

    def __enter__(self):
        self.runner = asyncio.Runner()
        self.runner.run(self._open())
        return self

    async def _close(self):
        await self.client.aclose()
        await self.lifespan.__aexit__(None, None, None)

    def __exit__(self, *_):
        try:
            self.runner.run(self._close())
        finally:
            self.runner.close()

    def request(self, method, url, **kwargs):
        return self.runner.run(self.client.request(method, url, **kwargs))

    def post(self, url, **kwargs):
        return self.request("POST", url, **kwargs)

    def get(self, url, **kwargs):
        return self.request("GET", url, **kwargs)

    def options(self, url, **kwargs):
        return self.request("OPTIONS", url, **kwargs)


def npm_doc(name="react", versions=None, *, recent=False):
    versions = versions if versions is not None else ["1.0.0", "18.2.0", "4.17.20"]
    created = (utcnow() - timedelta(days=2)).isoformat() if recent else "2000-01-01T00:00:00Z"
    return {"name": name, "description": "Synthetic registry fixture",
            "dist-tags": {"latest": versions[-1]}, "time": {"created": created, "modified": created},
            "versions": {v: {"name": name, "version": v} for v in versions}}


def pypi_doc(name="requests", versions=None):
    versions = versions if versions is not None else ["1.0.0", "2.19.1", "2.32.3"]
    return {"info": {"name": name, "version": versions[-1], "summary": "Synthetic fixture", "project_urls": {}},
            "releases": {v: [{"upload_time_iso_8601": "2000-01-01T00:00:00Z", "yanked": False}] for v in versions}}


def advisory(name="requests", ecosystem="PyPI", *, identity="TEST-ADVISORY-1", aliases=None, malicious=False):
    # Invented test advisory, never an empirical vulnerability label.
    item = {"id": identity, "aliases": aliases or [], "summary": "Synthetic advisory for transport tests",
            "references": [{"type": "ADVISORY", "url": "https://example.org/test-advisory"}],
            "severity": [{"type": "CVSS_V3", "score": "CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H"}],
            "affected": [{"package": {"name": name, "ecosystem": ecosystem},
                          "ranges": [{"type": "ECOSYSTEM", "events": [{"introduced": "0"}, {"fixed": "9.0.0"}]}]}]}
    if malicious:
        item["affected"][0]["database_specific"] = {"source": "https://github.com/ossf/malicious-packages/blob/main/test.json"}
    return item


def default_handler(request):
    assert request.url.scheme == "https"
    host, path = request.url.host, request.url.path
    if host == "registry.npmjs.org":
        name = path.lstrip("/")
        if name.endswith("/latest"):
            return httpx.Response(200, json={"name": name[:-7], "version": "1.0.0"})
        if name.startswith("missing-"):
            return httpx.Response(404, json={"error": "Not found"})
        return httpx.Response(200, json=npm_doc(name))
    if host == "pypi.org":
        name = path.split("/")[2]
        if name.startswith("missing-"):
            return httpx.Response(404, json={"message": "Not Found"})
        return httpx.Response(200, json=pypi_doc(name))
    if host == "api.osv.dev":
        query = json.loads(request.content)
        assert "version" in query
        return httpx.Response(200, json={})
    raise AssertionError("Unexpected upstream origin")


@pytest.fixture
def client_factory():
    with ExitStack() as stack:
        def make(handler=default_handler, **overrides):
            settings = Settings(_env_file=None, **{"max_retries": 0, "retry_base_seconds": 0, **overrides})
            history = FakeHistory()
            app = create_app(settings, transport=httpx.MockTransport(handler), history_repository=history)
            app.dependency_overrides[require_user] = lambda: Identity("11111111-1111-4111-8111-111111111111", "fixture@example.test", "synthetic-test-token")
            client = stack.enter_context(ASGIClient(app))
            history.cache = client.app.state.scanner.reports
            return client
        yield make


def scan(client, name="requests", version="2.19.1", ecosystem="PyPI", **options):
    return client.post("/api/v1/scans/packages", json={"packages": [
        {"ecosystem": ecosystem, "name": name, "version": version}], **options})
