"""Path/ZIP/structured-data guards. No extraction to disk or arbitrary URL reads."""

import io
import json
import re
import stat
import zipfile
from pathlib import PurePosixPath
from time import monotonic

import yaml

from ..errors import InputError

SOURCE_EXTENSIONS = {
    ".js",
    ".jsx",
    ".mjs",
    ".cjs",
    ".ts",
    ".tsx",
    ".mts",
    ".cts",
    ".py",
}
MANIFESTS = {
    "package.json",
    "package-lock.json",
    "npm-shrinkwrap.json",
    "yarn.lock",
    "pnpm-lock.yaml",
    "pyproject.toml",
    "poetry.lock",
    "pipfile",
    "pipfile.lock",
    "uv.lock",
    "requirements.txt",
    "tsconfig.json",
    "jsconfig.json",
}
IGNORED = {
    "node_modules",
    ".git",
    ".venv",
    "venv",
    "env",
    "__pycache__",
    "dist",
    "build",
    ".next",
    ".cache",
    "vendor",
    ".idea",
}


def path_name(path):
    if (
        not isinstance(path, str)
        or len(path) > 240
        or "\\" in path
        or re.search(r"[\x00-\x1f\x7f:]", path)
    ):
        raise ValueError("Unsafe project path")
    p = PurePosixPath(path)
    if p.is_absolute() or not p.parts or any(x in {"..", "."} for x in path.split("/")):
        raise ValueError("Unsafe project path")
    return str(p)


def allowed(path):
    p = PurePosixPath(path)
    name = p.name.lower()
    if (
        any(part.lower() in IGNORED for part in p.parts)
        or name.startswith(".")
        or any(
            w in name
            for w in ["credential", "private-key", "id_rsa", "id_ed25519", "secret"]
        )
    ):
        return False
    return (
        p.suffix.lower() in SOURCE_EXTENSIONS
        or name in MANIFESTS
        or bool(re.fullmatch(r"requirements[-.][a-z0-9_-]+\.txt", name))
    )


def depth_check(obj, max_depth=40):
    pending = [(obj, 0)]
    count = 0
    while pending:
        item, depth = pending.pop()
        count += 1
        if depth > max_depth or count > 50000:
            raise ValueError("Structured document nesting/item limit exceeded")
        if isinstance(item, dict):
            pending.extend((v, depth + 1) for v in item.values())
        elif isinstance(item, list):
            pending.extend((v, depth + 1) for v in item)
    return obj


def json_data(text):
    def pairs(items):
        result = {}
        for key, value in items:
            if key in result:
                raise ValueError("Duplicate JSON keys are unsupported")
            result[key] = value
        return result

    return depth_check(
        json.loads(
            text,
            object_pairs_hook=pairs,
            parse_constant=lambda _: (_ for _ in ()).throw(
                ValueError("Non-finite JSON")
            ),
        )
    )


def yaml_data(text):
    # Reject references before construction; safe_load alone does not bound alias expansion.
    for i, token in enumerate(yaml.scan(text, Loader=yaml.SafeLoader)):
        if i > 50000 or isinstance(
            token, (yaml.tokens.AliasToken, yaml.tokens.AnchorToken)
        ):
            raise ValueError("YAML anchors/aliases or excessive tokens are unsupported")

    class UniqueLoader(yaml.SafeLoader):
        pass

    def mapping(loader, node, deep=False):
        result = {}
        for key_node, value_node in node.value:
            key = loader.construct_object(key_node, deep=deep)
            if not isinstance(key, (str, int, float, bool)) or key in result:
                raise ValueError("Duplicate/complex YAML key")
            result[key] = loader.construct_object(value_node, deep=deep)
        return result

    UniqueLoader.add_constructor(
        yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, mapping
    )
    return depth_check(yaml.load(text, Loader=UniqueLoader))


def read_zip(data, settings):
    if len(data) > settings.project_zip_bytes:
        raise InputError(
            "ZIP exceeds compressed size limit.", code="zip_limit", status=413
        )
    files = []
    seen = set()
    total = 0
    ignored = 0
    start = monotonic()
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            entries = archive.infolist()
            if len(entries) > settings.project_archive_entries:
                raise ValueError("ZIP entry limit exceeded")
            for item in entries:
                if monotonic() - start > settings.project_parse_seconds:
                    raise ValueError("ZIP inspection deadline exceeded")
                path = path_name(item.orig_filename.rstrip("/"))
                if len(PurePosixPath(path).parts) > settings.project_directory_depth:
                    raise ValueError("ZIP directory depth limit exceeded")
                key = path.casefold()
                if key in seen:
                    raise ValueError("Duplicate archive paths are not allowed")
                seen.add(key)
                mode = item.external_attr >> 16
                if stat.S_ISLNK(mode) or (
                    stat.S_IFMT(mode) not in {0, stat.S_IFREG, stat.S_IFDIR}
                ):
                    raise ValueError("ZIP links/special files are not allowed")
                if item.flag_bits & 1:
                    raise ValueError("Encrypted archives are unsupported")
                total += item.file_size
                if total > min(
                    settings.project_uncompressed_bytes,
                    settings.project_memory_bytes // 8,
                ):
                    raise ValueError("ZIP decompressed budget exceeded")
                if item.file_size > max(1024, item.compress_size) * 200:
                    raise ValueError("Suspicious ZIP compression ratio")
                if item.is_dir():
                    continue
                if PurePosixPath(path).suffix.lower() in {
                    ".zip",
                    ".tar",
                    ".gz",
                    ".tgz",
                    ".7z",
                    ".rar",
                }:
                    raise ValueError("Nested archives are not accepted")
                if not allowed(path):
                    ignored += 1
                    continue
                if item.file_size > settings.project_file_bytes:
                    raise ValueError("Source/manifest file exceeds size limit")
                if len(files) >= settings.project_max_files:
                    raise ValueError("Supported file count limit exceeded")
                raw = archive.read(item)
                if len(raw) > settings.project_file_bytes or b"\x00" in raw:
                    raise ValueError("Binary or oversized source file")
                files.append(
                    {
                        "path": path,
                        "content": raw.decode("utf-8-sig"),
                        "language": "auto",
                    }
                )
    except (
        ValueError,
        UnicodeError,
        zipfile.BadZipFile,
        NotImplementedError,
        RuntimeError,
    ) as exc:
        raise InputError("ZIP rejected: " + str(exc)[:160], code="unsafe_zip") from None
    if not files:
        raise InputError(
            "No supported source or manifest files found.", code="no_supported_files"
        )
    return files, {
        "archive_entries": len(entries),
        "ignored_files": ignored,
        "decompressed_bytes": total,
    }
