"""Advanced flows against real ASGI/parser/schema with explicitly synthetic upstreams."""

import asyncio
import base64
import hashlib
import json

import httpx
import pytest

from backend.app.auth import Identity, require_user
from backend.app.config import Settings
from backend.app.errors import InputError
from backend.app.project.github import snapshot
from backend.app.project.sbom import validator

from .conftest import advisory, default_handler, npm_doc


def project(client, files=None, **options):
    return client.post(
        "/api/v1/project/files",
        json={
            "files": files or [{"path": "app.js", "content": 'import x from "react"'}],
            **options,
        },
    )


def test_source_scan_persists_evidence_without_source_and_keeps_versions_unknown(
    client_factory,
):
    client = client_factory()
    response = project(client)
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["schema_version"] == 2 and body["persistence"]["status"] == "saved"
    assert body["results"][0]["vulnerabilities"]["state"] == "version_unresolved"
    assert body["project"]["coverage"]["source_retained"] is False
    assert "import x from" not in json.dumps(body)
    assert body["results"][0]["ml"]["model_version"] == "synthetic-naming-v1"
    assert client.get("/api/v1/scans/" + body["scan_id"]).status_code == 200


def test_exact_transitive_advisory_path_upgrade_and_valid_sbom(client_factory):
    def handler(request):
        if request.url.host == "api.osv.dev":
            query = json.loads(request.content)
            return httpx.Response(
                200,
                json={"vulns": [advisory("child", "npm")]}
                if query["version"] == "1.0.0" and query["package"]["name"] == "child"
                else {},
            )
        if request.url.host == "registry.npmjs.org":
            return httpx.Response(
                200, json=npm_doc(request.url.path.lstrip("/"), ["1.0.0", "9.0.0"])
            )
        return default_handler(request)

    lock = {
        "lockfileVersion": 3,
        "packages": {
            "": {"dependencies": {"parent": "1.0.0"}},
            "node_modules/parent": {
                "name": "parent",
                "version": "1.0.0",
                "dependencies": {"child": "^1.0.0"},
            },
            "node_modules/child": {"version": "1.0.0"},
        },
    }
    client = client_factory(handler)
    response = project(
        client, [{"path": "package-lock.json", "content": json.dumps(lock)}]
    )
    assert response.status_code == 200, response.text
    body = response.json()
    graph = body["project"]["graph"]
    child = next(n for n in graph["nodes"] if n["name"] == "child")
    assert (
        child["depth"] == 2
        and len(child["path"]) == 3
        and child["security_state"] == "vulnerable"
    )
    upgrade = body["project"]["intelligence"]["upgrades"][0]
    assert upgrade["verified_no_matching_advisories"] and upgrade["major_change"]
    assert upgrade["declared_constraint_compatible"] is False
    assert upgrade["introduced_by"] == ["parent"]
    assert upgrade["dependency_path_labels"][0][-2:] == ["parent", "child"]
    exported = client.get("/api/v1/scans/" + body["scan_id"] + "/sbom.json")
    assert exported.status_code == 200
    document = exported.json()
    validator().validate(document)
    assert {c["name"] for c in document["components"] if c["type"] == "library"} == {
        "child",
        "parent",
    }
    assert any(d["dependsOn"] for d in document["dependencies"])


def test_similarity_rechecks_current_registry_and_never_replaces_name(client_factory):
    client = client_factory()
    body = project(client, [{"path": "app.js", "content": 'require("reqct")'}]).json()
    assert body["results"][0]["dependency"]["name"] == "reqct"
    suggestions = body["project"]["intelligence"]["suggestions"]
    assert any(
        s["name"] == "react" and s["registry_state"] == "exists" for s in suggestions
    )


def test_graph_sbom_comparison_and_explanation_are_owner_scoped(client_factory):
    client = client_factory()
    a = project(client).json()
    b = project(client, [{"path": "app.js", "content": 'import x from "axios"'}]).json()
    comparison = client.post(
        "/api/v1/scans/compare", json={"before": a["scan_id"], "after": b["scan_id"]}
    )
    assert (
        comparison.status_code == 200
        and comparison.json()["added"][0]["name"] == "axios"
    )
    assert (
        client.post(f"/api/v1/scans/{a['scan_id']}/packages/0/explain").status_code
        == 200
    )
    client.app.dependency_overrides[require_user] = lambda: Identity(
        "22222222-2222-4222-8222-222222222222", "other@example.test", "other-token"
    )
    for suffix in ["/graph", "/sbom.json", "/packages/0/explain"]:
        method = "POST" if suffix.endswith("/explain") else "GET"
        assert (
            client.request(method, "/api/v1/scans/" + a["scan_id"] + suffix).status_code
            == 404
        )
    assert (
        client.post(
            "/api/v1/scans/compare",
            json={"before": a["scan_id"], "after": b["scan_id"]},
        ).status_code
        == 404
    )


def test_legacy_report_exports_valid_declared_inventory_and_empty_graph(client_factory):
    client = client_factory()
    body = client.post(
        "/api/v1/scans/packages",
        json={"packages": [{"ecosystem": "npm", "name": "react", "version": "18.2.0"}]},
    ).json()
    validator().validate(
        client.get("/api/v1/scans/" + body["scan_id"] + "/sbom.json").json()
    )
    assert (
        client.get("/api/v1/scans/" + body["scan_id"] + "/graph").json()["nodes"] == []
    )


@pytest.mark.parametrize(
    "path",
    ["/api/v1/project/files", "/api/v1/project/github", "/api/v1/project/uploads"],
)
def test_new_scan_routes_require_authentication(client_factory, path):
    client = client_factory()
    client.app.dependency_overrides.clear()
    assert client.post(path, json={}).status_code == 401


def test_project_limits_and_invalid_paths_fail_without_crash(client_factory):
    client = client_factory(project_max_files=1)
    assert (
        project(client, [{"path": "../evil.py", "content": "import os"}]).status_code
        == 422
    )
    assert project(
        client,
        [
            {"path": "a.py", "content": "import os"},
            {"path": "b.py", "content": "import os"},
        ],
    ).status_code in {413, 422}


def test_github_pins_commit_verifies_blob_and_reports_truncation():
    content = b"import requests"
    blob = hashlib.sha1(
        b"blob " + str(len(content)).encode() + b"\0" + content
    ).hexdigest()
    seen = []

    def handler(request):
        seen.append(str(request.url))
        assert request.url.host == "api.github.com"
        path = request.url.path
        if path.endswith("/repos/test/repo"):
            data = {"private": False, "default_branch": "main"}
        elif "/commits/" in path:
            data = {"sha": "a" * 40, "commit": {"tree": {"sha": "b" * 40}}}
        elif "/git/trees/" in path:
            data = {
                "truncated": True,
                "tree": [
                    {
                        "path": "app.py",
                        "type": "blob",
                        "mode": "100644",
                        "sha": blob,
                        "size": len(content),
                    }
                ],
            }
        else:
            data = {"encoding": "base64", "content": base64.b64encode(content).decode()}
        return httpx.Response(200, json=data)

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as c:
            return await snapshot("https://github.com/test/repo", None, Settings(), c)

    files, metadata = asyncio.run(run())
    assert files[0]["content"] == "import requests"
    assert metadata["commit"] == "a" * 40 and metadata["partial"] and len(seen) == 4


@pytest.mark.parametrize(
    "status,code",
    [
        (404, "repository_not_found"),
        (429, "github_rate_limit"),
        (302, "github_unavailable"),
    ],
)
def test_github_failure_never_follows_redirect(status, code):
    async def run():
        async with httpx.AsyncClient(
            transport=httpx.MockTransport(
                lambda r: httpx.Response(
                    status, headers={"Location": "http://127.0.0.1"}
                )
            )
        ) as c:
            await snapshot("https://github.com/test/repo", None, Settings(), c)

    with pytest.raises(InputError) as error:
        asyncio.run(run())
    assert error.value.code == code


def test_batch_membership_hydrates_once_and_preserves_evidence(client_factory):
    calls = []

    def handler(request):
        if request.url.host == "api.osv.dev":
            calls.append(request.url.path)
            if request.url.path == "/v1/querybatch":
                queries = json.loads(request.content)["queries"]
                return httpx.Response(
                    200,
                    json={
                        "results": [
                            {"vulns": [{"id": "TEST-BATCH"}]}
                            if q["package"]["name"] == "react"
                            else {}
                            for q in queries
                        ]
                    },
                )
            if request.method == "GET":
                return httpx.Response(
                    200, json=advisory("react", "npm", identity="TEST-BATCH")
                )
            raise AssertionError("Unexpected individual query")
        return default_handler(request)

    client = client_factory(handler)
    packages = [
        {"ecosystem": "npm", "name": n, "version": "1.0.0"}
        for n in [
            "react",
            "axios",
            "zod",
            "lodash",
            "express",
            "chalk",
            "debug",
            "commander",
        ]
    ]
    body = client.post("/api/v1/scans/packages", json={"packages": packages}).json()
    assert len(calls) == 2 and calls[0] == "/v1/querybatch"
    item = next(r for r in body["results"] if r["dependency"]["name"] == "react")
    assert item["vulnerabilities"]["advisories"][0]["advisory_id"] == "TEST-BATCH"
    assert len(item["vulnerabilities"]["evidence"]) == 2
    assert all(
        r["vulnerabilities"]["state"] == "no_known_advisories"
        for r in body["results"]
        if r is not item
    )


def test_failed_batch_falls_back_to_exact_queries(client_factory):
    calls = []

    def handler(request):
        if request.url.path == "/v1/querybatch":
            calls.append("batch")
            return httpx.Response(503, json={})
        return default_handler(request)

    client = client_factory(handler)
    packages = [
        {"ecosystem": "npm", "name": "fixture" + str(i), "version": "1.0.0"}
        for i in range(8)
    ]
    body = client.post("/api/v1/scans/packages", json={"packages": packages}).json()
    assert calls == ["batch"] and all(
        r["vulnerabilities"]["state"] == "no_known_advisories" for r in body["results"]
    )


def test_multipart_unsafe_path_is_validation_error_not_internal_server_error(
    client_factory,
):
    client = client_factory()
    response = client.post(
        "/api/v1/project/uploads",
        files=[("files", ("../escape.py", b"import os", "text/plain"))],
    )
    assert (
        response.status_code == 422
        and response.json()["error"]["code"] == "invalid_project_input"
    )


def test_nested_manifest_roots_are_detected_without_inventing_workspace_edges(
    client_factory,
):
    client = client_factory()
    body = project(
        client,
        [
            {
                "path": "package.json",
                "content": '{"name":"root","dependencies":{"react":"18.2.0"}}',
            },
            {
                "path": "nested/pyproject.toml",
                "content": '[project]\nname="nested"\nversion="1.0.0"\ndependencies=["requests==2.32.3"]\n',
            },
        ],
        strategy="registry_only",
    ).json()
    assert body["project"]["coverage"]["monorepo_detected"] is True
    assert body["project"]["coverage"]["manifest_project_roots"] == 2
    assert not any(
        e["relation"] == "workspace" for e in body["project"]["graph"]["edges"]
    )
