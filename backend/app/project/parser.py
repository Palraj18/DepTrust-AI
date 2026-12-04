"""Parent process runs only our parser module, with a hard deadline and bounded output."""

import json
import os
import subprocess
import sys

from ..config import ROOT
from ..errors import InputError


def parse_project(files, aliases, settings):
    limits = {
        "components": settings.project_max_components,
        "directory_depth": settings.project_directory_depth,
        "files": settings.project_max_files,
        "file_bytes": settings.project_file_bytes,
        "total_bytes": settings.project_uncompressed_bytes,
        "memory_bytes": settings.project_memory_bytes,
        "seconds": settings.project_parse_seconds,
    }
    payload = json.dumps(
        {"files": files, "aliases": aliases, "limits": limits}, ensure_ascii=True
    ).encode()
    if len(payload) > 16 * 1024 * 1024:
        raise InputError("Project encoding exceeds input budget.", status=413)
    try:
        result = subprocess.run(
            [
                sys.executable,
                "-m",
                "backend.app.project.worker",
                str(settings.project_memory_bytes),
            ],
            input=payload,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            cwd=ROOT,
            timeout=settings.project_parse_seconds + 3,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
            check=False,
        )
        if result.returncode or len(result.stdout) > 16 * 1024 * 1024:
            raise InputError(
                "Parser worker exceeded its resource budget.",
                code="parser_resource_limit",
            )
        data = json.loads(result.stdout)
        if "error" in data:
            raise InputError(
                data["error"] + "; " + data.get("detail", ""),
                code="project_parse_failed",
            )
        return data["result"]
    except subprocess.TimeoutExpired:
        raise InputError(
            "Static parsing exceeded the configured deadline.",
            code="parser_timeout",
            status=408,
        ) from None
    except (ValueError, KeyError):
        raise InputError(
            "Static parser could not return a valid result.",
            code="parser_resource_limit",
        ) from None
