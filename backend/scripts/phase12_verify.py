"""Bounded opt-in verification against the existing local Docker stack.

Run after exporting frontend demoFixtures.js to .runtime/phase12-fixtures.json
and its ZIP to .runtime/phase12-demo.zip. No scanned code is executed.
Creates only reserved test accounts; keep them until browser checks finish,
then run phase4_live --cleanup. Never logs credentials or private reports.
"""
import asyncio
import hashlib
import json
import sys
import zipfile
from datetime import UTC, datetime
from uuid import uuid4

import httpx

from backend.app.config import ROOT, Settings
from backend.scripts.phase8_1_job_ux_live import fingerprint
from backend.scripts.phase8_1_live import accounts, checked

OUT = ROOT / "docs/test-results/phase12-live.json"
BASE = "http://127.0.0.1:8000"


async def main():
    settings = Settings()
    resume = "--resume" in sys.argv
    evidence = json.loads(OUT.read_text()) if resume else {"checked_at": datetime.now(UTC).isoformat(), "checks": []}
    OUT.write_text(json.dumps(evidence, indent=2), encoding="utf-8")

    def record(name, **details):
        evidence["checks"].append({"check": name, **details})
        OUT.write_text(json.dumps(evidence, indent=2), encoding="utf-8")
        print(name, flush=True)

    with zipfile.ZipFile(ROOT / ".git/deptrust-checkpoints/phase9-1-completed.zip") as archive:
        paths = [n for n in archive.namelist() if n.startswith("models/") and not n.endswith("/")]
        assert len(paths) == 36
        assert all(hashlib.sha256(archive.read(n)).digest() == hashlib.sha256((ROOT / n).read_bytes()).digest() for n in paths)
    record("frozen_models", matched=36, baseline="phase9-1-completed.zip")
    fixtures = json.loads((ROOT / ".runtime/phase12-fixtures.json").read_text())
    async with httpx.AsyncClient(timeout=180, trust_env=False) as client:
        fixture, auth = await accounts(client, settings)
        ids = [a["id"] for a in fixture["accounts"]]
        baseline_path = ROOT / ".runtime/phase12-private-before.json"
        before = json.loads(baseline_path.read_text()) if resume else await fingerprint(client, settings, ids)
        if not resume:
            baseline_path.write_text(json.dumps(before))
        record("readiness", response=checked(await client.get(BASE + "/api/v1/ready")))
        assert (await client.get(BASE + "/api/v1/scans")).status_code == 401
        assert (await client.get(BASE + "/api/v1/jobs")).status_code == 401
        record("unauthenticated_routes_denied", status=401)

        reports = []

        async def scan(name, endpoint, payload=None, **kwargs):
            prior = next((c for c in evidence["checks"] if c["check"] == name and c.get("status") == 200), None) if resume else None
            if prior:
                report = checked(await client.get(BASE + "/api/v1/scans/" + prior["scan_id"], headers=auth[0]))
                reports.append(report)
                return report
            r = await client.post(BASE + endpoint, headers=auth[0], json=payload, **kwargs)
            if r.status_code != 200:
                record(name, status=r.status_code, error=r.json().get("error"))
                return None
            report = r.json()
            assert report["persistence"]["status"] == "saved"
            reports.append(report)
            record(name, status=200, scan_id=report["scan_id"], results=len(report["results"]),
                   outcomes=[{"name": x["dependency"]["name"], "finding_types": [f["finding_type"] for f in x["findings"]],
                              "registry": x["registry"]["state"], "version": x["registry"]["version_state"],
                              "advisories": len(x["vulnerabilities"]["advisories"]), "vulnerability_state": x["vulnerabilities"]["state"]}
                             for x in report["results"]])
            return report

        manual = list(fixtures["DEMO_MANUAL_PACKAGES"]) + [
            {"ecosystem": "npm", "name": "react", "version": "999999.0.0"},
            {"ecosystem": "PyPI", "name": "requests", "version": None},
            {"ecosystem": "npm", "name": "deptrust-missing-" + uuid4().hex[:12], "version": "1.0.0"},
        ]
        for strategy in ["hybrid", "registry_only", "registry_osv"]:
            await scan("manual_" + strategy, "/api/v1/scans/packages", {"packages": manual, "strategy": strategy, "scan_name": "Phase 12 " + strategy})
        for kind, key in [("package.json", "DEMO_PACKAGE_JSON"), ("requirements.txt", "DEMO_REQUIREMENTS_TXT")]:
            await scan(kind, "/api/v1/scans/manifests", {"manifest_type": kind, "content": fixtures[key]})
        await scan("manifest_upload", "/api/v1/scans/uploads", data={"manifest_type": "package.json"},
                   files={"file": ("package.json", fixtures["DEMO_PACKAGE_JSON"], "application/json")})
        for group, mode in [("DEMO_SOURCE_EXAMPLES", "source"), ("DEMO_MANIFEST_EXAMPLES", "manifest"), ("DEMO_LOCKFILE_EXAMPLES", "lockfile")]:
            for name, entry in fixtures[group].items():
                await scan(name, "/api/v1/project/files", {"mode": mode, "files": [{"path": entry["path"], "content": entry["content"]}],
                           "aliases": [s.strip() for s in entry.get("aliases", "").split(",") if s.strip()]})
        bundle = [{"path": e["path"], "content": e["content"]} for e in fixtures["DEMO_PROJECT_BUNDLE"]]
        multi = await scan("multi_file", "/api/v1/project/files", {"files": bundle})
        await scan("zip", "/api/v1/project/uploads", files={"files": ("demo.zip", (ROOT / ".runtime/phase12-demo.zip").read_bytes(), "application/zip")})
        await scan("github", "/api/v1/project/github", {"url": fixtures["DEMO_GITHUB_REPO"]["url"], "ref": "main"})

        # Original persisted evidence, exports and bidirectional account boundaries.
        for report in [reports[0], multi]:
            if report is None:
                continue
            sid = report["scan_id"]
            stored = checked(await client.get(BASE + "/api/v1/scans/" + sid, headers=auth[0]))
            assert stored["results"] == report["results"]
            for suffix in ["", "/report.json", "/report.csv", "/sbom.json", "/graph"]:
                assert (await client.get(BASE + "/api/v1/scans/" + sid + suffix, headers=auth[1])).status_code == 404
            for suffix in ["/report.json", "/report.csv", "/sbom.json"]:
                response = await client.get(BASE + "/api/v1/scans/" + sid + suffix, headers=auth[0])
                record("export_response", scan_id=sid, format=suffix, status=response.status_code,
                       error=response.json().get("error") if response.status_code != 200 else None)
                assert response.status_code == 200 and response.content
                if suffix == "/report.json":
                    assert response.json()["results"] == report["results"]
                elif suffix == "/sbom.json":
                    assert response.json()["bomFormat"] == "CycloneDX"
                else:
                    assert report["results"][0]["dependency"]["name"] in response.text
            graph = checked(await client.get(BASE + "/api/v1/scans/" + sid + "/graph", headers=auth[0]))
            record("stored_exports_and_ownership", scan_id=sid, graph_nodes=len(graph["nodes"]), graph_edges=len(graph["edges"]))

        # Consume real authenticated SSE while the actual Celery worker runs.
        async def job(kind, payload):
            submitted = checked(await client.post(BASE + "/api/v1/jobs/" + kind, headers=auth[0], json=payload), 202)
            assert (await client.get(BASE + "/api/v1/jobs/" + submitted["id"], headers=auth[1])).status_code == 404
            states = [submitted]
            async with client.stream("GET", BASE + "/api/v1/jobs/" + submitted["id"] + "/events", headers=auth[0]) as stream:
                assert stream.status_code == 200
                async for line in stream.aiter_lines():
                    if line.startswith("data: "):
                        states.append(json.loads(line[6:]))
            for _ in range(60):
                final = checked(await client.get(BASE + "/api/v1/jobs/" + submitted["id"], headers=auth[0]))
                if final["state"] in {"completed", "completed_partial", "failed", "cancelled", "expired"}:
                    break
                await asyncio.sleep(2)
            record("celery_" + kind.replace("/", "_"), id=submitted["id"], terminal=final["state"],
                   observations=[{k: s.get(k) for k in ["state", "progress", "stage", "version", "processed", "total"]} for s in states])
            assert final["state"] in {"completed", "completed_partial"}, final.get("error_code")
            return final

        final = await job("manual", {"packages": manual[:3], "strategy": "hybrid", "scan_name": "Phase 12 real Celery scan"})
        shap_job = await job("artifacts/explain", {"report_id": final["report_id"], "result_index": 0})
        data = checked(await client.get(BASE + "/api/v1/jobs/" + shap_job["id"] + "/result", headers=auth[0]))
        shap = data["assessment"]["shap"]
        assert shap["additivity_error"] < 1e-5 and data["original_report_changed"] is False
        record("genuine_shap", assessment=data["assessment"])
        checked(await client.get(BASE + "/api/v1/jobs?limit=10", headers=auth[0]))
        history = checked(await client.get(BASE + "/api/v1/scans?limit=100", headers=auth[0]))
        dashboard = checked(await client.get(BASE + "/api/v1/dashboard", headers=auth[0]))
        assert dashboard["metrics"]["totalScans"] == history["total"]
        assert len(history["items"]) == history["total"], "Refuse a partial statistics comparison"
        record("dashboard_matches_history", total=history["total"], metrics=dashboard["metrics"])
        searched = checked(await client.get(BASE + "/api/v1/scans?q=lodash&category=vulnerable", headers=auth[0]))
        assert searched["total"] > 0
        assert all(x["summary"]["vulnerable_dependencies"] > 0 for x in searched["items"])
        record("history_search_and_filter", matches=searched["total"])
        for path in ["/api/v1/ml/status", "/api/v1/research", "/api/v1/ml/phase9", "/api/v1/ml/phase9-1"]:
            response = await client.get(BASE + path)
            record("public_aggregate", path=path, status=response.status_code)
        after = await fingerprint(client, settings, ids)
        assert before == after
        record("private_data_preserved", fingerprints=after)
    record("finished", browser_fixture_accounts_retained=True)


if __name__ == "__main__":
    asyncio.run(main())
