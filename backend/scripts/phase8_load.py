"""Run bounded Locust scenarios against the explicitly isolated fixture application."""

import csv
import json
import os
import subprocess
import time
import urllib.request
from pathlib import Path

import psutil

from backend.app.config import ROOT


def main():
    output = ROOT / "docs/test-results/phase8-load"
    output.mkdir(parents=True, exist_ok=True)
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
            stdout=log,
            stderr=log,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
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
            measured = psutil.Process(server.pid)
            # Python virtualenv launcher can own the real Python child on Windows.
            children = measured.children(recursive=True)
            if children:
                measured = children[-1]
            measured.cpu_percent()
            rows = []
            for users in (1, 5, 10, 25):
                if psutil.virtual_memory().available < 1_000_000_000:
                    rows.append({"users": users, "blocked": "available_RAM_below_1GB"})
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
                            }
                        )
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
                rows.append(
                    {
                        "users": users,
                        "locust": aggregate,
                        "status_codes": json.loads(
                            Path(str(prefix) + "-status.json").read_text()
                        ),
                        "api_peak_rss_bytes": max(r["rss"] for r in samples),
                        "api_peak_cpu_percent": max(r["cpu"] for r in samples),
                        "actual_fixture_snapshot": snapshot,
                    }
                )
                (output / "summary.json").write_text(
                    json.dumps(
                        {
                            "scope": "Controlled localhost: in-memory transaction fixture and mocked public APIs; real FastAPI, parsers, job engine and frozen Random Forest. No Redis/Celery/Postgres scaling claim.",
                            "duration_seconds_per_scenario": 35,
                            "results": rows,
                            "fifty_users": "Not run: conservative laptop resource budget.",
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
            for child in psutil.Process(server.pid).children(recursive=True):
                child.terminate()
            server.terminate()
            server.wait(timeout=15)


if __name__ == "__main__":
    main()
