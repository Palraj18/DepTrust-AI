"""Static-language/lock evidence tests; uploaded examples are never executed."""

import json
from time import monotonic

import pytest

from backend.app.project.graph import GraphBuilder
from backend.app.project.manifests import py_spec
from backend.app.project.source import parse_source
from backend.app.project.worker import parse


def project(files):
    return parse(
        {
            "files": [
                {"path": p, "content": c, "language": "auto"} for p, c in files.items()
            ],
            "limits": {
                "components": 1200,
                "files": 100,
                "file_bytes": 262144,
                "total_bytes": 8388608,
                "memory_bytes": 268435456,
                "seconds": 8,
            },
        }
    )


@pytest.mark.parametrize(
    "extension", ["js", "jsx", "mjs", "cjs", "ts", "tsx", "mts", "cts"]
)
def test_js_ts_structural_imports_subpaths_builtins_aliases_and_dynamic(extension):
    text = """import x from 'lodash/fp';
const y = require('@scope/pkg/sub');
const z = import('axios');
export { X } from 'zod';
import fs from 'node:fs';
import os from 'os';
import local from './local';
import aliased from '@/helper';
const unresolved = import(variable);
"""
    g = GraphBuilder()
    parse_source(
        g,
        {"path": "app." + extension, "content": text, "language": "auto"},
        ["app." + extension],
        ["@/"],
        monotonic() + 5,
    )
    assert {n["name"] for n in g.nodes.values() if n["kind"] == "package"} == {
        "lodash",
        "@scope/pkg",
        "axios",
        "zod",
    }
    assert any(i["classification"] == "unresolved_dynamic" for i in g.imports)
    assert any(i.get("line") == 1 and i.get("module") == "lodash/fp" for i in g.imports)
    assert sum(i["classification"] == "standard_library" for i in g.imports) == 2


def test_typescript_type_only_imports_and_shadowed_require_are_not_runtime_claims():
    r = project(
        {
            "a.ts": 'import type { X } from "zod"; function f(require) { return require("fake-package"); }'
        }
    )
    assert any(i.get("type_only") for i in r["imports"])
    assert "fake-package" not in {n["name"] for n in r["nodes"]}
    assert any(i["classification"] == "unresolved_shadowed" for i in r["imports"])


def test_python_aliases_stdlib_local_mapping_ambiguity_and_static_dynamic(tmp_path):
    target = tmp_path / "never-created"
    text = f"""import os, sys
import requests as r
from PIL import Image
from sklearn import metrics
import yaml, bs4, cv2
from .local import helper
import util
import unknown_distribution_alias
import importlib as il
il.import_module("httpx")
__import__(variable)
open({str(target)!r},"w").write("must not run")
"""
    r = project({"app.py": text, "util.py": "import json"})
    names = {n["name"] for n in r["nodes"] if n["kind"] == "package"}
    assert {
        "requests",
        "pillow",
        "scikit-learn",
        "pyyaml",
        "beautifulsoup4",
        "httpx",
    } <= names
    assert not {"os", "sys", "util", "cv2", "unknown-distribution-alias"} & names
    assert any(
        i["classification"] == "unresolved_distribution" and i.get("module") == "cv2"
        for i in r["imports"]
    )
    assert not target.exists()


@pytest.mark.parametrize("text", ["import !not valid", "x = (" * 1000])
def test_malformed_python_is_explicitly_partial(text):
    r = project({"a.py": text})
    assert r["issues"] and r["files"][0]["status"] == "partial"


@pytest.mark.parametrize("version", [1, 2, 3])
def test_npm_lock_versions_and_transitive_paths(version):
    package = {"name": "controlled-project", "dependencies": {"parent": "^1.0.0"}}
    lock = {"name": "controlled-project", "lockfileVersion": version}
    if version == 1:
        lock["dependencies"] = {
            "parent": {"version": "1.0.0", "requires": {"child": "2.0.0"}},
            "child": {"version": "2.0.0"},
        }
    else:
        lock["packages"] = {
            "": package,
            "node_modules/parent": {
                "version": "1.0.0",
                "dependencies": {"child": "2.0.0"},
            },
            "node_modules/child": {"version": "2.0.0"},
        }
    r = project(
        {"package.json": json.dumps(package), "package-lock.json": json.dumps(lock)}
    )
    nodes = {n["name"]: n for n in r["nodes"]}
    assert (
        nodes["parent"]["version"] == "1.0.0" and nodes["child"]["version"] == "2.0.0"
    )
    assert any(
        e["source"] == nodes["parent"]["id"] and e["target"] == nodes["child"]["id"]
        for e in r["edges"]
    )


def test_npm_multiple_instances_cycles_and_manifest_lock_mismatch():
    lock = {
        "lockfileVersion": 3,
        "packages": {
            "": {"dependencies": {"a": "^2.0.0"}},
            "node_modules/a": {"version": "1.0.0", "dependencies": {"b": "1.0.0"}},
            "node_modules/b": {"version": "1.0.0", "dependencies": {"a": "1.0.0"}},
            "node_modules/b/node_modules/a": {"version": "3.0.0"},
        },
    }
    r = project({"package-lock.json": json.dumps(lock)})
    from backend.app.project.versions import conflict_analysis

    conflicts = conflict_analysis(r)
    assert any(c["kind"] == "confirmed_constraint_mismatch" for c in conflicts)
    assert any(c["kind"] == "multiple_versions_information" for c in conflicts)


def test_npm_workspaces_are_local_project_edges_not_registry_packages():
    files = {
        "package.json": json.dumps(
            {
                "name": "root-app",
                "workspaces": ["packages/*"],
                "dependencies": {"workspace-child": "workspace:*"},
            }
        ),
        "packages/child/package.json": json.dumps(
            {"name": "workspace-child", "dependencies": {"lodash": "4.17.20"}}
        ),
    }
    r = project(files)
    assert any(e["relation"] == "workspace_dependency" for e in r["edges"])
    assert not any(
        n["kind"] == "package" and n["name"] == "workspace-child" for n in r["nodes"]
    )


@pytest.mark.parametrize(
    "path,text,expected",
    [
        (
            "yarn.lock",
            '"foo@^1.0.0":\n  version "1.2.0"\n  dependencies:\n    bar "2.0.0"\n\nbar@2.0.0:\n  version "2.0.0"\n',
            {"foo", "bar"},
        ),
        (
            "yarn.lock",
            '__metadata:\n  version: 8\n"foo@npm:^1":\n  version: 1.2.0\n  dependencies:\n    bar: "npm:2.0.0"\n"bar@npm:2.0.0":\n  version: 2.0.0\n',
            {"foo", "bar"},
        ),
        (
            "pnpm-lock.yaml",
            'lockfileVersion: "9.0"\nimporters:\n  .:\n    dependencies:\n      foo:\n        specifier: ^1.0.0\n        version: 1.2.0\npackages:\n  foo@1.2.0: {}\nsnapshots:\n  foo@1.2.0: {}\n',
            {"foo"},
        ),
        (
            "pnpm-lock.yaml",
            "lockfileVersion: 6.0\ndependencies:\n  foo:\n    specifier: ^1\n    version: 1.2.0\npackages:\n  /foo@1.2.0: {}\n",
            {"foo"},
        ),
        (
            "pyproject.toml",
            '[project]\nname="app"\ndependencies=["requests>=2; python_version >= \'3.10\'", "Pillow[extra]==10.0.0"]\n[project.optional-dependencies]\ntest=["pytest>=8"]\n',
            {"requests", "pillow", "pytest"},
        ),
        (
            "Pipfile",
            '[packages]\nrequests="==2.19.1"\n[dev-packages]\npytest="*"\n',
            {"requests", "pytest"},
        ),
        (
            "Pipfile.lock",
            '{"_meta":{"pipfile-spec":6},"default":{"requests":{"version":"==2.19.1"}},"develop":{}}',
            {"requests"},
        ),
        (
            "poetry.lock",
            '[[package]]\nname="requests"\nversion="2.19.1"\n[package.dependencies]\nurllib3="<1.24"\n[[package]]\nname="urllib3"\nversion="1.23"\n[metadata]\nlock-version="2.1"\n',
            {"requests", "urllib3"},
        ),
        (
            "uv.lock",
            'version=1\n[[package]]\nname="app"\nversion="0.1.0"\nsource={virtual="."}\ndependencies=[{name="requests"}]\n[[package]]\nname="requests"\nversion="2.19.1"\nsource={registry="https://pypi.org/simple"}\n',
            {"requests"},
        ),
        (
            "requirements-prod.txt",
            'requests==2.19.1\n-r secrets.txt\nhttpx>=0.20; python_version >= "3.10"\n',
            {"requests", "httpx"},
        ),
    ],
)
def test_supported_manifest_and_lock_subsets(path, text, expected):
    r = project({path: text})
    assert {n["name"] for n in r["nodes"] if n["kind"] == "package"} == expected


@pytest.mark.parametrize(
    "spec,expected",
    [
        ("^0.0.3", ">=0.0.3,<0.0.4"),
        ("^0.2.3", ">=0.2.3,<0.3.0"),
        ("^1.2.3", ">=1.2.3,<2.0.0"),
        ("~1.2.3", ">=1.2.3,<1.3"),
        ("*", ""),
    ],
)
def test_poetry_basic_numeric_constraint_translation(spec, expected):
    assert py_spec(spec) == expected


@pytest.mark.parametrize(
    "path,content",
    [
        ("pnpm-lock.yaml", "lockfileVersion: 999\n"),
        ("poetry.lock", '[metadata]\nlock-version="99"'),
        ("uv.lock", "version=999"),
        ("package-lock.json", '{"lockfileVersion":99}'),
        ("package.json", '{"dependencies": []}'),
        ("package.json", '{"dependencies":{},"dependencies":{}}'),
        ("pyproject.toml", "[bad\n"),
        ("pnpm-lock.yaml", "x: &a [1]\ny: *a\n"),
        ("pnpm-lock.yaml", 'x: !!python/object/apply:os.system ["should-not-run"]'),
    ],
)
def test_unsupported_or_malformed_formats_are_explicit(path, content):
    r = project({path: content})
    assert r["issues"] and r["files"][0]["status"] == "unsupported_or_malformed"


def test_cycles_shared_dependencies_and_pinned_constraints_are_evidenced():
    from backend.app.project.versions import conflict_analysis

    g = GraphBuilder()
    root = g.project_root("package.json", "npm", "app")
    a = g.package("npm", "a", "1.0.0", "package.json", instance="a")
    b = g.package("npm", "b", "1.0.0", "package.json", instance="b")
    g.edge(root, a, "declared", "direct", "1.0.0")
    g.edge(a, b, "lock_dependency", "transitive", "^1.0.0")
    g.edge(b, a, "lock_dependency", "transitive", "1.0.0")
    graph = g.finalize()
    assert sorted(graph["cycles"][0]) == sorted([a, b])
    assert next(n for n in graph["nodes"] if n["id"] == b)["path"] == [root, a, b]
    assert not conflict_analysis(graph)


def test_incompatible_python_pins_are_distinct_from_marker_compatibility_concerns():
    from backend.app.project.versions import conflict_analysis

    plain = project({"requirements.txt": "requests==1.0.0\nrequests>=2.0\n"})
    assert any(
        c["kind"] == "incompatible_declared_constraints"
        for c in conflict_analysis(plain)
    )
    conditional = project(
        {
            "requirements.txt": 'requests==1.0.0;python_version < "3.0"\nrequests>=2.0;python_version >= "3.0"\n'
        }
    )
    kinds = [c["kind"] for c in conflict_analysis(conditional)]
    assert (
        "conditional_compatibility_concern" in kinds
        and "incompatible_declared_constraints" not in kinds
    )


def test_shadowed_python_dynamic_loader_is_not_assumed_to_import_distribution():
    graph = project({"app.py": 'def f(__import__):\n    __import__("requests")\n'})
    assert not [n for n in graph["nodes"] if n["kind"] == "package"]


def test_import_observation_cap_applies_to_dynamic_expressions():
    graph = project(
        {
            "app.py": "import importlib\n"
            + "importlib.import_module(expression)\n" * 5100
        }
    )
    assert len(graph["imports"]) <= 5000 and graph["issues"]


def test_verified_reference_candidates_support_bounded_affixes_without_unrelated_suffixes():
    from backend.app.project.intelligence import similarity_candidates

    rows = similarity_candidates("PyPI", "official-requests")
    assert any(r["name"] == "requests" and r["bounded_affix_match"] for r in rows)
    assert not any(
        r["name"] == "requests"
        for r in similarity_candidates("PyPI", "requests-completely-unrelated")
    )


def test_project_root_identity_does_not_depend_on_manifest_upload_order():
    files = {
        "package.json": '{"name":"app","dependencies":{"react":"1.0.0"}}',
        "package-lock.json": '{"name":"app","lockfileVersion":3,"packages":{"":{"dependencies":{"react":"1.0.0"}},"node_modules/react":{"version":"1.0.0"}}}',
    }
    a = project(files)
    b = project(dict(reversed(list(files.items()))))
    assert {n["id"] for n in a["nodes"]} == {n["id"] for n in b["nodes"]}
    assert {(e["source"], e["target"], e["relation"]) for e in a["edges"]} == {
        (e["source"], e["target"], e["relation"]) for e in b["edges"]
    }
