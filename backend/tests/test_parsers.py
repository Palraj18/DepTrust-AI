import json

import pytest

from backend.app.config import Settings
from backend.app.errors import InputError
from backend.app.models import Ecosystem, ManualPackage
from backend.app.parsers import exact_npm_version, parse_manifest, parse_manual

SETTINGS = Settings(_env_file=None)


def test_npm_all_sections_deduplicate_contexts_and_keep_conflicting_pins():
    doc = {"dependencies": {"react": "18.2.0"}, "devDependencies": {"react": "18.2.0"},
           "peerDependencies": {"react": "^18"}, "optionalDependencies": {"@scope/pkg": "1.0.0"}}
    deps = parse_manifest("package.json", json.dumps(doc), SETTINGS)
    assert len(deps) == 3
    assert len(deps[0].contexts) == 2
    assert deps[0].exact_version == "18.2.0"
    assert deps[1].reference_kind == "exact"  # optionalDependencies precedes peers
    assert deps[2].reference_kind == "range"


def test_npm_alias_uses_registry_target_and_keeps_declared_name():
    dep = parse_manifest("package.json", '{"dependencies":{"alias":"npm:@scope/pkg@1.0.0"}}', SETTINGS)[0]
    assert dep.name == "@scope/pkg"
    assert dep.contexts[0].declared_name == "alias"
    assert dep.exact_version == "1.0.0"


@pytest.mark.parametrize("value", ["{}", "[]", "{", '{"dependencies":[]}', '{"dependencies":{"a":1}}',
                                  '{"dependencies":{"a":"1","a":"2"}}', '{"x":NaN}'])
def test_malformed_or_empty_package_json(value):
    with pytest.raises(InputError):
        parse_manifest("package.json", value, SETTINGS)


def test_python_extras_markers_comments_and_normalization():
    deps = parse_manifest("requirements.txt", '# comment\nRequests[socks]==2.19.1; python_version < "3.12" # note\nmy_pkg>=1.0\n', SETTINGS)
    assert deps[0].name == "requests" and deps[0].exact_version == "2.19.1"
    assert deps[0].contexts[0].extras == ["socks"]
    assert deps[0].contexts[0].marker == 'python_version < "3.12"'
    assert deps[0].contexts[0].line == 2
    assert deps[1].name == "my-pkg" and deps[1].reference_kind == "range"


def test_python_duplicate_lines_and_equivalent_names():
    deps = parse_manifest("requirements.txt", "my_pkg==1.0\nmy-pkg==1.0", SETTINGS)
    assert len(deps) == 1 and len(deps[0].contexts) == 2


def test_hash_options_and_continuations():
    content = "requests==2.19.1 \\\n  --hash=sha256:" + "a" * 64
    deps = parse_manifest("requirements.txt", content, SETTINGS)
    assert deps[0].exact_version == "2.19.1"


@pytest.mark.parametrize("text", ["requests=>4", "not a requirement ???", "requests==1 \\", "requests==1 --hash=sha256:bad"])
def test_invalid_requirements(text):
    with pytest.raises(InputError):
        parse_manifest("requirements.txt", text, SETTINGS)


@pytest.mark.parametrize("text", ["-r https://user:secret@example.org/req.txt", "--index-url https://secret@example.org/", "-e ./project", "requests @ https://user:secret@example.org/r.whl", "requests===https://user:secret@example.org/x"])
def test_unsupported_python_sources_are_diagnostics_and_redacted(text):
    dep = parse_manifest("requirements.txt", text, SETTINGS)[0]
    assert dep.reference_kind == "unsupported"
    assert "secret" not in dep.model_dump_json()


@pytest.mark.parametrize("spec", ["file:../x", "workspace:*", "git+https://user:secret@example.org/x", "https://example.org/x.tgz"])
def test_unsupported_npm_sources(spec):
    dep = parse_manifest("package.json", json.dumps({"dependencies": {"foo": spec}}), SETTINGS)[0]
    assert dep.reference_kind in {"unsupported", "local"}
    assert "example.org" not in dep.model_dump_json()


def test_dependency_and_manifest_limits():
    with pytest.raises(InputError) as error:
        parse_manifest("requirements.txt", "requests\nnumpy", Settings(_env_file=None, max_dependencies=1))
    assert error.value.status == 413
    with pytest.raises(InputError) as error:
        parse_manifest("requirements.txt", "x" * 257, Settings(_env_file=None, max_manifest_bytes=256))
    assert error.value.code == "manifest_too_large"


def test_declaration_limit_stops_before_parsing_remaining_lines():
    with pytest.raises(InputError) as error:
        parse_manifest("requirements.txt", "requests\nnumpy\nnot valid ???", Settings(_env_file=None, max_dependencies=1))
    assert error.value.code == "dependency_limit"


def test_requirement_line_byte_limit():
    with pytest.raises(InputError) as error:
        parse_manifest("requirements.txt", "x" * 8193, SETTINGS)
    assert error.value.code == "declaration_too_large"


def test_manual_versions_and_no_import_mapping():
    deps = parse_manual([ManualPackage(ecosystem=Ecosystem.pypi, name="cv2", version="1.0")], SETTINGS)
    assert deps[0].name == "cv2" and deps[0].exact_version == "1.0"


@pytest.mark.parametrize("spec,exact", [("1.2.3", True), ("1.2.3-beta.1+build", True), ("01.2.3", False),
                                       ("1.2.3-beta.01", False), ("1.2", False), ("^1.2.3", False)])
def test_exact_npm_version_identification(spec, exact):
    assert exact_npm_version(spec) == exact
