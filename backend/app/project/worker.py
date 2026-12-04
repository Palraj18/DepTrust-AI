"""Trusted parser subprocess. Source text enters stdin and is never imported/evaluated."""

import hashlib
import json
import sys
from pathlib import PurePosixPath
from time import monotonic

from .resources import bound_memory


def parse(payload):
    from yaml import YAMLError

    from .graph import GraphBuilder
    from .manifests import connect_workspaces, parse_manifest, reconcile
    from .safety import SOURCE_EXTENSIONS, allowed, path_name
    from .source import parse_source

    limits = payload["limits"]
    files = payload["files"]
    aliases = payload.get("aliases", [])
    start = monotonic()
    g = GraphBuilder(limits["components"])
    seen = set()
    total = 0
    if len(files) > limits["files"]:
        raise ValueError("Supported file count exceeds configured limit")
    source_files = []
    for file in files:
        path = path_name(file["path"])
        if len(PurePosixPath(path).parts) > limits.get("directory_depth", 15):
            raise ValueError("Project directory depth limit exceeded")
        key = path.casefold()
        if key in seen:
            raise ValueError("Duplicate file paths are not allowed")
        seen.add(key)
        raw = file["content"].encode()
        total += len(raw)
        if len(raw) > limits["file_bytes"] or total > min(
            limits["total_bytes"], limits["memory_bytes"] // 8
        ):
            raise ValueError("Project input byte budget exceeded")
        if b"\x00" in raw:
            raise ValueError("Binary source data is not accepted")
        if not allowed(path):
            g.issue(path, "Ignored unsupported or sensitive file.")
            continue
        record = {
            "path": path,
            "bytes": len(raw),
            "sha256": hashlib.sha256(raw).hexdigest(),
            "status": "parsed",
        }
        g.files.append(record)
        if (
            PurePosixPath(path).suffix.lower() in SOURCE_EXTENSIONS
            or file.get("language", "auto") != "auto"
        ):
            record["status"] = "pending"
            source_files.append(file)
            continue
        try:
            result = parse_manifest(g, file)
            record.update(result)
            if result.get("configuration"):
                paths = (
                    result["configuration"].get("compilerOptions", {}).get("paths", {})
                )
                aliases.extend(k.split("*")[0] for k in paths if "*" in k)
                record.pop("configuration", None)
        except (
            ValueError,
            TypeError,
            KeyError,
            AttributeError,
            RecursionError,
            YAMLError,
        ) as exc:
            record["status"] = "unsupported_or_malformed"
            g.issue(
                path,
                "Document could not be fully parsed: " + type(exc).__name__,
                kind="parse_error",
            )
    reconcile(g)
    connect_workspaces(g)
    for source_index, file in enumerate(source_files):
        if monotonic() - start > limits["seconds"]:
            g.issue(file["path"], "Parsing deadline reached.", kind="partial_parse")
            for remaining in source_files[source_index:]:
                next(r for r in g.files if r["path"] == remaining["path"])["status"] = (
                    "not_analyzed_deadline"
                )
            break
        try:
            next(r for r in g.files if r["path"] == file["path"])["status"] = "parsed"
            parse_source(
                g, file, [f["path"] for f in files], aliases, start + limits["seconds"]
            )
        except (ValueError, SyntaxError, RecursionError, TypeError) as exc:
            g.issue(
                file["path"],
                "Source parser could not fully analyze this file: "
                + type(exc).__name__,
                getattr(exc, "lineno", None),
                kind="parse_error",
            )
            next(r for r in g.files if r["path"] == file["path"])["status"] = "partial"
    graph = g.finalize()
    graph["parse_duration_ms"] = (monotonic() - start) * 1000
    return graph


def main():
    memory = int(sys.argv[1])
    bounded = bound_memory(memory)
    try:
        raw = sys.stdin.buffer.read(16 * 1024 * 1024 + 1)
        if len(raw) > 16 * 1024 * 1024:
            raise ValueError("Worker input budget exceeded")
        result = parse(json.loads(raw))
        result["worker_memory_limit_applied"] = bounded
        sys.stdout.write(json.dumps({"result": result}, ensure_ascii=True))
    except Exception as exc:  # noqa: BLE001 - untrusted parser boundary returns no source/traceback
        sys.stdout.write(
            json.dumps(
                {
                    "error": "Static parsing failed: " + type(exc).__name__,
                    "detail": str(exc)[:180]
                    if isinstance(exc, ValueError)
                    else "Malformed or resource-limited input.",
                }
            )
        )


if __name__ == "__main__":
    main()
