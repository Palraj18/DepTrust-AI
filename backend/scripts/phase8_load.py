"""Run bounded Locust scenarios against the explicitly isolated fixture application."""

import csv
import hashlib
import json
import os
import shutil
import subprocess
import tempfile
import time
import urllib.request
from datetime import UTC, datetime
from pathlib import Path

import psutil

from backend.app.config import ROOT


def main():
    output = ROOT / "docs/test-results/phase8-load"
    output.mkdir(parents=True, exist_ok=True)
    available = psutil.virtual_memory().available
    if available < 1_000_000_000:
        blocked = {
            "checked_at": datetime.now(UTC).isoformat(),
            "blocked": "available_RAM_below_1GB",
            "available_bytes": available,
            "scenarios_not_run": [1, 5, 10, 25],
            "existing_results_preserved": True,
        }
        (output / "latest-attempt.json").write_text(json.dumps(blocked, indent=2))
        print(json.dumps(blocked))
        return
    runtime = ROOT / ".runtime"
    python = ROOT / ".venv/Scripts/python.exe"
    locust = ROOT / ".load-venv/Scripts/locust.exe"
    if not locust.exists():
        raise RuntimeError(
            "Install the isolated backend/requirements-load.txt environment first"
        )
    # Refuse an occupied port instead of targeting an unrelated server.
    import socket

    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 8001))
    with (runtime / "load-server.log").open("w") as log:
        server = subprocess.Popen(
            [
                str(python),
                "-m",
                "uvicorn",
                "backend.tests.load_app:app",
                "--host",
                "127.0.0.1",
                "--port",
                "8001",
                "--no-access-log",
            ],
            cwd=ROOT,
            env={
                **os.environ,
                "OMP_NUM_THREADS": "1",
                "OPENBLAS_NUM_THREADS": "1",
                "MKL_NUM_THREADS": "1",
                "NUMEXPR_NUM_THREADS": "1",
            },
            stdout=log,
            stderr=log,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        temporary_input_dir = None
        try:
            for _ in range(60):
                try:
                    urllib.request.urlopen(
                        "http://127.0.0.1:8001/api/v1/live", timeout=1
                    ).close()
                    break
                except OSError:
                    time.sleep(0.5)
            else:
                raise RuntimeError("Isolated load server did not start")
            with urllib.request.urlopen(
                "http://127.0.0.1:8001/__fixture__/measure", timeout=5
            ) as response:
                temporary_input_dir = json.load(response)["temporary_input_dir"]
            measured = psutil.Process(server.pid)
            # Python virtualenv launcher can own the real Python child on Windows.
            children = measured.children(recursive=True)
            if children:
                measured = children[-1]
            measured.cpu_percent()
            rows = []
            for users in (1, 5, 10, 25):
                # Windows can reclaim exited Locust working sets asynchronously.
                # Require a sustained shortage, not a single transient sample.
                for _ in range(15):
                    if psutil.virtual_memory().available >= 1_000_000_000:
                        break
                    time.sleep(1)
                if psutil.virtual_memory().available < 1_000_000_000:
                    (output / "latest-attempt.json").write_text(
                        json.dumps(
                            {
                                "checked_at": datetime.now(UTC).isoformat(),
                                "blocked": "available_RAM_below_1GB",
                                "users_not_started": users,
                                "completed_scenarios": len(rows),
                                "existing_results_preserved": True,
                            },
                            indent=2,
                        )
                    )
                    break
                prefix = output / str(users)
                env = {
                    **os.environ,
                    "DEPTRUST_LOAD_CODES": str(prefix) + "-status.json",
                }
                with (runtime / f"locust-{users}.log").open("w") as locust_log:
                    process = subprocess.Popen(
                        [
                            str(locust),
                            "-f",
                            "backend/tests/locustfile.py",
                            "--host",
                            "http://127.0.0.1:8001",
                            "--headless",
                            "-u",
                            str(users),
                            "-r",
                            str(users),
                            "-t",
                            "35s",
                            "--csv",
                            str(prefix),
                            "--only-summary",
                        ],
                        cwd=ROOT,
                        env=env,
                        stdout=locust_log,
                        stderr=locust_log,
                        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
                    )
                    samples = []
                    while process.poll() is None:
                        samples.append(
                            {
                                "rss": measured.memory_info().rss,
                                "cpu": measured.cpu_percent(),
                                "host_available_bytes": psutil.virtual_memory().available,
                            }
                        )
                        if samples[-1]["host_available_bytes"] < 536_870_912:
                            owned = psutil.Process(process.pid)
                            for child in owned.children(recursive=True):
                                child.terminate()
                            process.terminate()
                            process.wait(timeout=15)
                            (output / "latest-attempt.json").write_text(
                                json.dumps(
                                    {
                                        "blocked": "available_RAM_below_512MiB_during_scenario",
                                        "users": users,
                                        "completed_scenarios": len(rows),
                                    },
                                    indent=2,
                                )
                            )
                            return
                        time.sleep(1)
                if process.returncode:
                    raise RuntimeError(
                        f"Locust scenario {users} failed; inspect private runtime log"
                    )
                with open(
                    str(prefix) + "_stats.csv", newline="", encoding="utf-8"
                ) as file:
                    aggregate = next(
                        r for r in csv.DictReader(file) if r["Name"] == "Aggregated"
                    )
                snapshot = json.load(
                    urllib.request.urlopen(
                        "http://127.0.0.1:8001/__fixture__/measure", timeout=5
                    )
                )
                snapshot.pop("temporary_input_dir", None)
                rows.append(
                    {
                        "users": users,
                        "locust": aggregate,
                        "status_codes": json.loads(
                            Path(str(prefix) + "-status.json").read_text()
                        ),
                        "api_peak_rss_bytes": max(r["rss"] for r in samples),
                        "api_peak_cpu_percent": max(r["cpu"] for r in samples),
                        "host_min_available_bytes": min(
                            r["host_available_bytes"] for r in samples
                        ),
                        "actual_fixture_snapshot": snapshot,
                    }
                )
                (output / "summary.json").write_text(
                    json.dumps(
                        {
                            "scope": "Controlled localhost: in-memory transaction fixture and mocked public APIs/Auth lookup; real ES256 verification, FastAPI, parsers, job engine and frozen Random Forest. No Redis/Celery/Postgres scaling claim.",
                            "duration_seconds_per_scenario": 35,
                            "numeric_thread_cap": 1,
                            "source_sha256": {
                                name: hashlib.sha256(
                                    (ROOT / name).read_bytes()
                                ).hexdigest()
                                for name in [
                                    "backend/app/jobs/storage.py",
                                    "backend/app/jobs/engine.py",
                                    "backend/tests/load_app.py",
                                    "backend/tests/locustfile.py",
                                ]
                            },
                            "results": rows,
                            "fifty_users": "Not run: conservative laptop resource budget.",
                        },
                        indent=2,
                    )
                )
            if len(rows) == 4:
                (output / "latest-attempt.json").write_text(
                    json.dumps(
                        {
                            "checked_at": datetime.now(UTC).isoformat(),
                            "completed_scenarios": 4,
                            "all_requested_completed": True,
                            "unexpected_http_failures": sum(
                                int(r["locust"]["Failure Count"]) for r in rows
                            ),
                            "fifty_users": "not run under the conservative laptop budget",
                        },
                        indent=2,
                    )
                )
            print(
                json.dumps(
                    {
                        "completed_scenarios": len(rows),
                        "output": str(output / "summary.json"),
                    }
                )
            )
        finally:
            # Only the subprocess tree started here is terminated; never unrelated processes.
            children = psutil.Process(server.pid).children(recursive=True)
            for child in children:
                child.terminate()
            server.terminate()
            server.wait(timeout=15)
            psutil.wait_procs(children, timeout=10)
            if temporary_input_dir:
                target = Path(temporary_input_dir).resolve()
                assert (
                    target.parent == Path(tempfile.gettempdir()).resolve()
                    and target.name.startswith("deptrust-load-")
                    and not target.is_symlink()
                )
                shutil.rmtree(target, ignore_errors=False) if target.exists() else None


if __name__ == "__main__":
    main()
