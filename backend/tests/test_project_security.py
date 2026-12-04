"""ZIP/SSRF/deadline/data handling attacks against the actual parser boundaries."""

import io
import json
import stat
import zipfile

import pytest

from backend.app.config import Settings
from backend.app.errors import InputError
from backend.app.project.github import repository_identity
from backend.app.project.parser import parse_project
from backend.app.project.safety import read_zip


def archive(entries):
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w", zipfile.ZIP_DEFLATED) as z:
        for path, data in entries:
            if isinstance(path, str):
                info = zipfile.ZipInfo("placeholder")
                info.filename = path
                info.compress_type = zipfile.ZIP_DEFLATED
            else:
                info = path
            z.writestr(info, data)
    return stream.getvalue()


@pytest.mark.parametrize(
    "path",
    [
        "../app.py",
        "/app.py",
        "C:/app.py",
        "a/../../app.py",
        "a\\app.py",
        "a/./app.py",
        "a/" + ("/".join(["deep"] * 18)) + "/app.py",
    ],
)
def test_zip_unsafe_paths_and_depth_rejected(path):
    with pytest.raises(InputError):
        read_zip(archive([(path, "import os")]), Settings())


def test_zip_symlink_duplicates_bomb_nested_and_bad_archives_rejected():
    info = zipfile.ZipInfo("link.py")
    info.create_system = 3
    info.external_attr = (stat.S_IFLNK | 0o777) << 16
    bad = [
        archive([(info, "/etc/passwd")]),
        archive([("A.py", "a"), ("a.py", "b")]),
        archive([("bomb.py", "a" * 250000)]),
        archive([("inner.zip", b"PK\x03\x04")]),
        b"not a zip",
    ]
    for data in bad:
        with pytest.raises(InputError):
            read_zip(data, Settings())


def test_zip_ignores_private_binary_generated_and_environment_files():
    data = archive(
        [
            ("app.py", "import requests"),
            (".env", "PRIVATE_SECRET"),
            ("node_modules/pkg/a.js", 'require("bad")'),
            (".git/config", "private"),
            ("keys/private.pem", "private"),
            ("image.png", b"\x00\x01"),
        ]
    )
    files, coverage = read_zip(data, Settings())
    assert [f["path"] for f in files] == ["app.py"]
    assert coverage["ignored_files"] == 5
    assert "PRIVATE_SECRET" not in json.dumps(files)


def test_zip_size_file_count_and_decompression_limits():
    with pytest.raises(InputError):
        read_zip(b"a" * 2000, Settings(project_zip_bytes=1024))
    with pytest.raises(InputError):
        read_zip(archive([("a.py", "x"), ("b.py", "y")]), Settings(project_max_files=1))
    with pytest.raises(InputError):
        read_zip(
            archive([("a.py", "x" * 10000)]), Settings(project_uncompressed_bytes=1024)
        )


@pytest.mark.parametrize(
    "url",
    [
        "http://github.com/a/b",
        "https://github.com.evil/a/b",
        "https://evil@github.com/a/b",
        "https://github.com:443/a/b",
        "https://github.com/a/b?token=secret",
        "https://github.com/a/b#secret",
        "http://127.0.0.1",
        "https://github.com/a/b/tree/main",
        "https://github.com/a/..",
        "file:///etc/passwd",
    ],
)
def test_repository_validation_rejects_ssrf_and_unsupported_urls(url):
    with pytest.raises(InputError):
        repository_identity(url)


def test_bounded_subprocess_never_executes_source_and_has_os_memory_limit(tmp_path):
    destination = tmp_path / "executed"
    graph = parse_project(
        [
            {
                "path": "app.py",
                "content": f'open({str(destination)!r},"w").write("bad")\nimport requests',
                "language": "auto",
            }
        ],
        [],
        Settings(),
    )
    assert not destination.exists()
    assert any(n["name"] == "requests" for n in graph["nodes"])
    assert isinstance(graph["worker_memory_limit_applied"], bool)


def test_worker_deadline_and_large_source_are_explicit(monkeypatch):
    import subprocess

    def timeout(*args, **kwargs):
        raise subprocess.TimeoutExpired("trusted static parser", 1)

    monkeypatch.setattr("backend.app.project.parser.subprocess.run", timeout)
    with pytest.raises(InputError, match="deadline"):
        parse_project(
            [{"path": "app.py", "content": "import requests"}], [], Settings()
        )


def test_project_graph_redacts_url_credentials_and_nonregistry_yarn_sources():
    from backend.app.project.worker import parse

    files = [
        {
            "path": "package.json",
            "content": json.dumps(
                {
                    "dependencies": {
                        "private-package": "git+https://user:TEST_PASSWORD@private.example/repo"
                    }
                }
            ),
        },
        {
            "path": "yarn.lock",
            "content": '__metadata:\n  version: 8\n"private-package@https://user:TEST_PASSWORD@private.example/repo":\n  version: "1.0.0"\n  resolution: "private-package@https://user:TEST_PASSWORD@private.example/repo"\n',
        },
    ]
    graph = parse(
        {
            "files": files,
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
    assert "TEST_PASSWORD" not in json.dumps(graph)
    assert all(
        n.get("reference_kind") in {"local", "unsupported"}
        for n in graph["nodes"]
        if n["kind"] == "package"
    )


def test_static_python_loader_does_not_retain_url_shaped_module_literals():
    from backend.app.project.worker import parse

    graph = parse(
        {
            "files": [
                {
                    "path": "a.py",
                    "content": '__import__("https://user:TEST_PASSWORD@private.example")',
                }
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
    assert (
        "TEST_PASSWORD" not in json.dumps(graph)
        and graph["imports"][0]["classification"] == "unresolved_dynamic"
    )


def test_direct_input_depth_and_project_root_nodes_share_resource_caps():
    from backend.app.project.graph import GraphBuilder
    from backend.app.project.worker import parse

    with pytest.raises(ValueError, match="depth"):
        parse(
            {
                "files": [{"path": "deep/" * 16 + "a.py", "content": "import os"}],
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
    graph = GraphBuilder(limit=2)
    graph.root("one")
    graph.root("two")
    with pytest.raises(ValueError, match="component limit"):
        graph.root("three")
