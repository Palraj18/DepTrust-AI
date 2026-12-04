"""Reproducible bounded live examples and controlled timings. No model training.

Uses only the two temporary reserved-domain accounts from phase4_live.
Credentials are read locally and never included in outputs.
"""

import asyncio
import io
import json
import time
import zipfile

import httpx

from backend.app.config import ROOT, Settings
from backend.app.main import create_app
from backend.app.project.parser import parse_project
from backend.app.project.sbom import validator

OUT = ROOT / "research/phase7"


async def main():
    OUT.mkdir(exist_ok=True)
    settings = Settings()
    accounts = json.loads((ROOT / "backend/.phase4-test-accounts.json").read_text())[
        "accounts"
    ]
    assert all(
        a["email"].startswith("phase4-") and a["email"].endswith("@example.test")
        for a in accounts
    )
    async with httpx.AsyncClient(timeout=45, trust_env=False) as remote:
        tokens = []
        for account in accounts:
            r = await remote.post(
                settings.supabase_url + "/auth/v1/token?grant_type=password",
                headers={
                    "apikey": settings.supabase_publishable_key.get_secret_value()
                },
                json={"email": account["email"], "password": account["password"]},
            )
            r.raise_for_status()
            tokens.append(r.json()["access_token"])
        headers = [{"Authorization": "Bearer " + t} for t in tokens]
        # Registry metadata proves each relationship in this deliberately partial excerpt.
        metadata = []
        for name, version in [
            ("express", "4.17.1"),
            ("body-parser", "1.19.0"),
            ("qs", "6.7.0"),
        ]:
            url = "https://registry.npmjs.org/" + name + "/" + version
            r = await remote.get(url)
            r.raise_for_status()
            d = r.json()
            metadata.append(
                {
                    "url": url,
                    "name": d["name"],
                    "version": d["version"],
                    "dependencies": d.get("dependencies", {}),
                    "license": d.get("license"),
                    "dist_integrity": d.get("dist", {}).get("integrity"),
                }
            )
        assert metadata[0]["dependencies"]["body-parser"] == "1.19.0"
        assert metadata[1]["dependencies"]["qs"] == "6.7.0"
        lock = {
            "name": "controlled-partial-excerpt",
            "lockfileVersion": 3,
            "packages": {"": {"dependencies": {"express": "4.17.1"}}},
        }
        for i, d in enumerate(metadata):
            deps = (
                {"body-parser": d["dependencies"]["body-parser"]}
                if i == 0
                else {"qs": d["dependencies"]["qs"]}
                if i == 1
                else {}
            )
            lock["packages"]["node_modules/" + d["name"]] = {
                "version": d["version"],
                "dependencies": deps,
                "license": d["license"],
                "integrity": d["dist_integrity"],
            }
        provenance = {
            "scope": "Controlled partial lock excerpt; other registry-declared edges intentionally excluded. Not a complete install graph.",
            "registry_metadata": metadata,
        }
        (OUT / "transitive-provenance.json").write_text(
            json.dumps(provenance, indent=2)
        )
        (OUT / "example-package-lock.json").write_text(json.dumps(lock, indent=2))
        app = create_app(settings)
        async with app.router.lifespan_context(app):  # noqa: SIM117 - retain explicit lifecycle scope
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app),
                base_url="http://127.0.0.1:8000",
                timeout=180,
            ) as c:
                checks = []
                reports = {}

                async def scan(label, files, mode="files"):
                    start = time.perf_counter()
                    r = await c.post(
                        "/api/v1/project/files",
                        headers=headers[0],
                        json={
                            "scan_name": "Phase7 verification " + label,
                            "mode": mode,
                            "files": files,
                        },
                    )
                    assert r.status_code == 200, (label, r.status_code, r.text[:200])
                    body = r.json()
                    assert body["persistence"]["status"] == "saved", body["persistence"]
                    reports[label] = body
                    checks.append(
                        {
                            "check": label,
                            "passed": True,
                            "wall_ms": round((time.perf_counter() - start) * 1000, 2),
                            "processing_ms": body["processing_duration_ms"],
                            "components": body["project"]["coverage"]["components"],
                        }
                    )
                    (OUT / (label + "-report.json")).write_text(
                        json.dumps(body, indent=2)
                    )
                    return body

                source = await scan(
                    "source",
                    [
                        {
                            "path": "app.py",
                            "content": "import requests\nfrom PIL import Image\nimport os\nimport unknown_distribution_name\n",
                        }
                    ],
                    "source",
                )
                transitive = await scan(
                    "transitive",
                    [{"path": "package-lock.json", "content": json.dumps(lock)}],
                    "lockfile",
                )
                assert any(
                    n["name"] == "qs" and n["depth"] == 3
                    for n in transitive["project"]["graph"]["nodes"]
                )
                # ZIP uses exact same static fixture; no temporary extraction on disk.
                stream = io.BytesIO()
                with zipfile.ZipFile(stream, "w", zipfile.ZIP_DEFLATED) as z:
                    z.writestr("package-lock.json", json.dumps(lock))
                    z.writestr("app.ts", 'import express from "express";')
                    z.writestr(".env", "IGNORED_TEST_SECRET")
                r = await c.post(
                    "/api/v1/project/uploads",
                    headers=headers[0],
                    files=[
                        ("files", ("project.zip", stream.getvalue(), "application/zip"))
                    ],
                )
                assert r.status_code == 200, r.text[:200]
                archive = r.json()
                reports["zip"] = archive
                (OUT / "zip-report.json").write_text(json.dumps(archive, indent=2))
                checks.append(
                    {
                        "check": "zip_scan_saved",
                        "passed": archive["persistence"]["status"] == "saved",
                        "ignored_files": archive["project"]["archive"]["ignored_files"],
                    }
                )
                # One bounded public GitHub snapshot; no authenticated GitHub access.
                start = time.perf_counter()
                r = await c.post(
                    "/api/v1/project/github",
                    headers=headers[0],
                    json={
                        "url": "https://github.com/pypa/sampleproject",
                        "scan_name": "Phase7 public sampleproject",
                    },
                )
                if r.status_code == 200:
                    github = r.json()
                    reports["github"] = github
                    (OUT / "github-report.json").write_text(
                        json.dumps(github, indent=2)
                    )
                    checks.append(
                        {
                            "check": "github_public_snapshot",
                            "passed": github["persistence"]["status"] == "saved",
                            "commit": github["project"]["repository"]["commit"],
                            "coverage": github["project"]["coverage"],
                            "wall_ms": round((time.perf_counter() - start) * 1000, 2),
                        }
                    )
                else:
                    checks.append(
                        {
                            "check": "github_public_snapshot",
                            "passed": False,
                            "status": r.status_code,
                            "error": r.json(),
                        }
                    )
                for label, body in reports.items():
                    sid = body["scan_id"]
                    for suffix in ["/graph", "/sbom.json"]:
                        assert (
                            await c.get(
                                "/api/v1/scans/" + sid + suffix, headers=headers[1]
                            )
                        ).status_code == 404
                    sbom = await c.get(
                        "/api/v1/scans/" + sid + "/sbom.json", headers=headers[0]
                    )
                    assert sbom.status_code == 200
                    validator().validate(sbom.json())
                    (OUT / (label + ".cdx.json")).write_text(
                        json.dumps(sbom.json(), indent=2)
                    )
                compare = await c.post(
                    "/api/v1/scans/compare",
                    headers=headers[0],
                    json={"before": source["scan_id"], "after": transitive["scan_id"]},
                )
                assert compare.status_code == 200
                (OUT / "comparison.json").write_text(
                    json.dumps(compare.json(), indent=2)
                )
                assert (
                    await c.post(
                        "/api/v1/scans/compare",
                        headers=headers[1],
                        json={
                            "before": source["scan_id"],
                            "after": transitive["scan_id"],
                        },
                    )
                ).status_code == 404
                explained = await c.post(
                    f"/api/v1/scans/{source['scan_id']}/packages/0/explain",
                    headers=headers[0],
                )
                assert explained.status_code == 200
                (OUT / "individual-shap.json").write_text(
                    json.dumps(explained.json(), indent=2)
                )
                checks.append(
                    {
                        "check": "owner_graph_sbom_comparison_shap_cross_account_denied",
                        "passed": True,
                        "reports": len(reports),
                    }
                )
                (OUT / "live-results.json").write_text(
                    json.dumps(
                        {
                            "checks": checks,
                            "all_passed": all(x["passed"] for x in checks),
                        },
                        indent=2,
                    )
                )
    timings = []
    # Controlled parser measurements have generated graph labels, never empirical security labels.
    for count in [3, 40, 100]:
        files = [
            {
                "path": f"src/f{i}.ts",
                "content": f'import x from "fixture-{i}";\n',
                "language": "auto",
            }
            for i in range(count)
        ]
        repetitions = []
        for _ in range(3):
            start = time.perf_counter()
            graph = parse_project(files, [], settings)
            repetitions.append(round((time.perf_counter() - start) * 1000, 2))
        timings.append(
            {
                "files": count,
                "bytes": sum(len(f["content"]) for f in files),
                "components": sum(n["kind"] == "package" for n in graph["nodes"]),
                "wall_ms": repetitions,
                "memory_limit_applied": graph["worker_memory_limit_applied"],
                "method": "isolated parser incl process startup; controlled generated identifiers, no network",
            }
        )
    (OUT / "parser-performance.json").write_text(json.dumps(timings, indent=2))
    print(
        json.dumps({"live_checks_saved": True, "controlled_parser_sizes": [3, 40, 100]})
    )


if __name__ == "__main__":
    asyncio.run(main())
