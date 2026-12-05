"""One registry per process; API and worker are separately scraped services."""

import os
from time import perf_counter

import psutil
from prometheus_client import (
    CollectorRegistry,
    Counter,
    Gauge,
    Histogram,
    generate_latest,
)

registry = CollectorRegistry()
HTTP_COUNT = Counter(
    "deptrust_http_requests_total",
    "HTTP responses",
    ["service", "route", "method", "status"],
    registry=registry,
)
HTTP_TIME = Histogram(
    "deptrust_http_duration_seconds",
    "HTTP duration",
    ["service", "route"],
    registry=registry,
)
CACHE = Counter(
    "deptrust_cache_total",
    "Public cache operations",
    ["service", "outcome"],
    registry=registry,
)
CACHE_GENERATION = Gauge(
    "deptrust_cache_generation",
    "Last observed database cache generation; zero before synchronization",
    ["service"],
    registry=registry,
)
EXTERNAL = Histogram(
    "deptrust_external_duration_seconds",
    "External JSON request duration",
    ["service", "origin"],
    registry=registry,
)
EXTERNAL_ERRORS = Counter(
    "deptrust_external_errors_total",
    "External failures",
    ["service", "origin", "reason"],
    registry=registry,
)
JOBS = Counter(
    "deptrust_job_transitions_total",
    "Worker outcomes",
    ["service", "state"],
    registry=registry,
)
JOB_TIME = Histogram(
    "deptrust_job_duration_seconds",
    "Worker attempt duration",
    ["service"],
    registry=registry,
)
ML_TIME = Histogram(
    "deptrust_ml_duration_seconds",
    "ML or SHAP wall time",
    ["service", "operation"],
    registry=registry,
)
ML_REQUESTS = Counter(
    "deptrust_ml_requests_total",
    "Assessment calls separated into fresh computation, cache reuse and failure",
    ["service", "operation", "outcome"],
    registry=registry,
)
ML_CALL_TIME = Histogram(
    "deptrust_ml_call_duration_seconds",
    "Assessment call wall time, including dispatch and cache access, by outcome",
    ["service", "operation", "outcome"],
    registry=registry,
)


def observe_ml(operation, elapsed, value=None, *, outcome=None):
    if outcome is None:
        outcome = (
            "unavailable"
            if not value or not value.get("available")
            else "memory_cache"
            if value.get("cache_hit")
            else "computed"
        )
    ML_TIME.labels(SERVICE, operation).observe(elapsed)
    ML_REQUESTS.labels(SERVICE, operation, outcome).inc()
    ML_CALL_TIME.labels(SERVICE, operation, outcome).observe(elapsed)


RSS = Gauge(
    "deptrust_process_memory_bytes",
    "Actual process RSS",
    ["service"],
    registry=registry,
)
CPU = Gauge(
    "deptrust_process_cpu_percent",
    "Process CPU percent since prior sample",
    ["service"],
    registry=registry,
)
QUEUE = Gauge(
    "deptrust_jobs", "Authoritative jobs by state", ["state"], registry=registry
)
WORKERS = Gauge(
    "deptrust_workers_available", "Workers with recent heartbeat", registry=registry
)
MODEL = Gauge(
    "deptrust_model_available",
    "Trusted active model availability",
    ["service"],
    registry=registry,
)
WAIT = Histogram(
    "deptrust_queue_wait_seconds",
    "Time from queued creation to worker claim",
    ["service"],
    registry=registry,
)
SERVICE = os.getenv("DEPTRUST_SERVICE", "api")
PROCESS = psutil.Process()


def operational_snapshot():
    """Process-lifetime aggregates only; no user, URL or package data."""
    values = {
        "rate_limited_requests": 0,
        "external_failures": 0,
        "cache_unavailable": 0,
    }
    for family in registry.collect():
        for sample in family.samples:
            if (
                sample.name == "deptrust_http_requests_total"
                and sample.labels.get("status") == "429"
            ):
                values["rate_limited_requests"] += sample.value
            elif sample.name == "deptrust_external_errors_total":
                values["external_failures"] += sample.value
            elif (
                sample.name == "deptrust_cache_total"
                and sample.labels.get("outcome") == "unavailable"
            ):
                values["cache_unavailable"] += sample.value
    return {"scope": "current_API_process_since_restart", **values}


def scrape():
    from ..ml.lifecycle import get_active_model

    MODEL.labels(SERVICE).set(bool(get_active_model().status().get("available")))
    RSS.labels(SERVICE).set(PROCESS.memory_info().rss)
    CPU.labels(SERVICE).set(PROCESS.cpu_percent())
    return generate_latest(registry)


class MetricsMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        start = perf_counter()
        status = 500

        async def capture(message):
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
            await send(message)

        try:
            return await self.app(scope, receive, capture)
        finally:
            route = getattr(scope.get("route"), "path", "unmatched")
            method = (
                scope["method"]
                if scope["method"]
                in {"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"}
                else "OTHER"
            )
            HTTP_COUNT.labels(SERVICE, route, method, str(status)).inc()
            HTTP_TIME.labels(SERVICE, route).observe(perf_counter() - start)
