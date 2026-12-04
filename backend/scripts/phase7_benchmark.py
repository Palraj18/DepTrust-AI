"""Controlled full-pipeline timings with synthetic upstreams; not production throughput."""

import asyncio
import json
from time import perf_counter

import httpx

from backend.app.auth import Identity, require_user
from backend.app.config import ROOT, Settings
from backend.app.main import create_app
from backend.tests.conftest import default_handler
from backend.tests.fakes import FakeHistory


async def main():
    def upstream(request):
        if request.url.path == "/v1/querybatch":
            return httpx.Response(
                200,
                json={"results": [{} for _ in json.loads(request.content)["queries"]]},
            )
        return default_handler(request)

    results = []
    for count in [3, 40, 100]:
        rows = []
        for _ in range(3):
            history = FakeHistory()
            settings = Settings(_env_file=None, max_retries=0)
            app = create_app(
                settings,
                transport=httpx.MockTransport(upstream),
                history_repository=history,
            )
            app.dependency_overrides[require_user] = lambda: Identity(
                "11111111-1111-4111-8111-111111111111",
                "benchmark@example.test",
                "synthetic",
            )
            packages = {
                "": {
                    "dependencies": {"fixture-" + str(i): "1.0.0" for i in range(count)}
                }
            }
            packages.update(
                {
                    "node_modules/fixture-" + str(i): {"version": "1.0.0"}
                    for i in range(count)
                }
            )
            text = json.dumps({"lockfileVersion": 3, "packages": packages})
            async with (
                app.router.lifespan_context(app),
                httpx.AsyncClient(
                    transport=httpx.ASGITransport(app=app),
                    base_url="http://127.0.0.1:8000",
                ) as client,
            ):
                start = perf_counter()
                response = await client.post(
                    "/api/v1/project/files",
                    json={
                        "files": [{"path": "package-lock.json", "content": text}],
                        "strategy": "hybrid",
                    },
                )
                wall = (perf_counter() - start) * 1000
                assert response.status_code == 200, response.text
                body = response.json()
                assert (
                    len(body["results"]) == count
                    and body["persistence"]["status"] == "saved"
                )
                assert all(
                    r["vulnerabilities"]["state"] == "no_known_advisories"
                    for r in body["results"]
                )
                assert all(not r["ml"].get("shap") for r in body["results"])
                rows.append(
                    {
                        "wall_ms": round(wall, 2),
                        "pipeline_ms": round(body["processing_duration_ms"], 2),
                    }
                )
        results.append(
            {"components": count, "input_bytes": len(text), "repetitions": rows}
        )
    (ROOT / "research/phase7/pipeline-performance.json").write_text(
        json.dumps(
            {
                "method": "Cold per-repetition HTTP cache and ASGI lifespan, real isolated parsing/graph/inference, synthetic zero-delay registry/OSV and in-memory persistence; first run includes model load. No SHAP eagerly computed. Not live network or production throughput.",
                "sizes": results,
            },
            indent=2,
        )
    )
    print(
        "Saved controlled full-pipeline measurements for 3, 40 and 100 exact identities."
    )


if __name__ == "__main__":
    asyncio.run(main())
