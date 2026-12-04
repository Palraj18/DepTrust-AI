"""Controlled localhost workload; never point at public registries or hosted services."""

from collections import Counter
from random import uniform

import gevent
from locust import HttpUser, between, events, task

codes = Counter()


@events.request.add_listener
def count_codes(response=None, **kwargs):
    if response is not None:
        codes[str(response.status_code)] += 1


@events.quitting.add_listener
def save_codes(environment, **kwargs):
    import json
    import os
    from pathlib import Path

    Path(os.environ["DEPTRUST_LOAD_CODES"]).write_text(json.dumps(dict(codes)))


class ScanUser(HttpUser):
    wait_time = between(0.3, 0.7)

    def on_start(self):
        if self.host != "http://127.0.0.1:8001":
            raise RuntimeError(
                "Controlled load is restricted to the isolated localhost fixture server"
            )
        for _ in range(5):
            with self.client.post(
                "/__fixture__/identity",
                name="POST controlled ES256 identity",
                catch_response=True,
            ) as response:
                if response.status_code == 429:
                    response.success()  # Expected backpressure, retained in raw status counts.
                elif response.status_code == 200:
                    self.client.headers["Authorization"] = (
                        "Bearer " + response.json()["token"]
                    )
                    break
                else:
                    raise RuntimeError("Controlled identity creation failed")
            gevent.sleep(1 + uniform(0, 0.2))
        else:
            raise RuntimeError("Controlled identity capacity remained unavailable")
        self.job = None

    @task(4)
    def queued_scan(self):
        if self.job:
            with self.client.get(
                "/api/v1/jobs/" + self.job, name="GET owned job", catch_response=True
            ) as response:
                if response.status_code == 200 and response.json()["state"] in {
                    "completed",
                    "completed_partial",
                    "failed",
                    "cancelled",
                    "expired",
                }:
                    if response.json().get("report_id"):
                        with self.client.get(
                            "/api/v1/scans/" + response.json()["report_id"],
                            name="GET owned report",
                            catch_response=True,
                        ) as report:
                            if report.status_code == 429:
                                report.success()
                    self.job = None
                if response.status_code == 429:
                    response.success()
            return
        payload = {
            "packages": [
                {"name": "react", "ecosystem": "npm", "version": "18.2.0"},
                {"name": "requests", "ecosystem": "PyPI", "version": "2.32.3"},
            ],
            "strategy": "hybrid",
        }
        with self.client.post(
            "/api/v1/jobs/manual",
            json=payload,
            name="POST queued hybrid scan",
            catch_response=True,
        ) as response:
            if response.status_code == 202:
                self.job = response.json()["id"]
            elif response.status_code == 429:
                response.success()

    @task(1)
    def synchronous_scan(self):
        with self.client.post(
            "/api/v1/scans/packages",
            json={
                "packages": [{"name": "react", "ecosystem": "npm", "version": "18.2.0"}]
            },
            name="POST synchronous scan",
            catch_response=True,
        ) as response:
            if response.status_code == 429:
                response.success()
