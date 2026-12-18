import asyncio
import ipaddress
import json
import logging
import os
import re
from time import perf_counter
from urllib.parse import urlsplit
from uuid import uuid4

from starlette.responses import JSONResponse

logger = logging.getLogger("deptrust")


def error_body(code: str, message: str) -> dict:
    return {"error": {"code": code, "message": message}}


class LocalBoundary:
    """Request boundary for loopback development or explicitly configured hosting."""

    def __init__(self, app, settings):
        self.app = app
        self.settings = settings

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        headers = dict(scope["headers"])
        public = self.settings.deployment_mode == "public"
        local = False
        if not public:
            peer = (scope.get("client") or ("", 0))[0]
            try:
                local = ipaddress.ip_address(peer).is_loopback or any(
                    ipaddress.ip_address(peer) in ipaddress.ip_network(net)
                    for net in self.settings.trusted_proxy_networks
                )
            except ValueError:
                local = False
        try:
            host_header = headers.get(b"host", b"").decode("ascii")
            host = urlsplit("//" + host_header).hostname
        except (ValueError, UnicodeError):
            host = None
        if public:
            # Render supplies this hostname at runtime. Do not trust forwarded host or
            # client-IP headers: Uvicorn runs with proxy-header parsing disabled.
            render_host = os.getenv("RENDER_EXTERNAL_HOSTNAME", "").lower().rstrip(".")
            render_host_valid = bool(
                re.fullmatch(r"[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.onrender\.com", render_host)
            )
            local_aliases = {
                "localhost", "127.0.0.1", "::1", "backend", "worker"
            }
            configured_public_hosts = {
                candidate.lower()
                for candidate in self.settings.trusted_hosts
                if candidate.lower() not in local_aliases
                and candidate.lower() not in self.settings.internal_hosts
            }
            allowed_hosts = configured_public_hosts | (
                {render_host} if render_host_valid else set()
            )
            host_allowed = host in allowed_hosts and host_header.lower() == host
        else:
            allowed_hosts = {
                candidate.lower()
                for candidate in (*self.settings.internal_hosts, *self.settings.trusted_hosts)
            }
            host_allowed = host in allowed_hosts
        if (not public and not local) or not host_allowed:
            return await JSONResponse(
                error_body(
                    "local_only",
                    "This scanner accepts only trusted network clients and hosts.",
                ),
                403,
            )(scope, receive, send)
        origin = headers.get(b"origin", b"").decode("latin-1")
        same_origin = f"{scope.get('scheme', 'http')}://{host_header}"
        if origin and origin not in {*self.settings.cors_origins, same_origin}:
            return await JSONResponse(
                error_body("origin_not_allowed", "Origin is not permitted."), 403
            )(scope, receive, send)
        return await self.app(scope, receive, send)


class RequestLimits:
    def __init__(self, app, settings):
        self.app = app
        self.settings = settings
        self.admission = asyncio.Semaphore(settings.max_active_requests)

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        if self.admission.locked():
            return await JSONResponse(
                error_body(
                    "request_capacity", "Request capacity reached. Retry shortly."
                ),
                429,
                headers={"Retry-After": "1"},
            )(scope, receive, send)
        async with self.admission:
            return await self._limited_call(scope, receive, send)

    async def _limited_call(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        request_id = str(uuid4())
        scope.setdefault("state", {})["request_id"] = request_id
        start = perf_counter()
        headers = dict(scope["headers"])
        length = headers.get(b"content-length")
        try:
            declared = int(length) if length is not None else 0
            if declared < 0:
                raise ValueError
        except ValueError:
            return await JSONResponse(
                error_body("invalid_length", "Invalid Content-Length."), 400
            )(scope, receive, send)
        byte_limit = (
            self.settings.project_request_bytes
            if scope["path"].startswith(("/api/v1/project/", "/api/v1/jobs/"))
            else self.settings.max_request_bytes
        )
        if declared > byte_limit:
            return await JSONResponse(
                error_body(
                    "request_too_large", "Request exceeds the configured byte limit."
                ),
                413,
            )(scope, receive, send)
        if headers.get(b"content-encoding", b"identity").lower() != b"identity":
            return await JSONResponse(
                error_body(
                    "unsupported_encoding",
                    "Compressed request bodies are not accepted.",
                ),
                415,
            )(scope, receive, send)
        body = bytearray()
        try:
            async with asyncio.timeout(self.settings.request_body_timeout_seconds):
                while True:
                    message = await receive()
                    if message["type"] == "http.disconnect":
                        return
                    chunk = message.get("body", b"")
                    if len(body) + len(chunk) > byte_limit:
                        return await JSONResponse(
                            error_body(
                                "request_too_large",
                                "Request exceeds the configured byte limit.",
                            ),
                            413,
                        )(scope, receive, send)
                    body.extend(chunk)
                    if not message.get("more_body", False):
                        break
        except TimeoutError:
            return await JSONResponse(
                error_body("request_timeout", "Request body read timed out."), 408
            )(scope, receive, send)
        consumed = False

        async def replay():
            nonlocal consumed
            if not consumed:
                consumed = True
                return {"type": "http.request", "body": bytes(body), "more_body": False}
            return await receive()

        async def with_headers(message):
            if message["type"] == "http.response.start":
                message["headers"] = list(message.get("headers", [])) + [
                    (b"x-request-id", request_id.encode()),
                    (b"x-content-type-options", b"nosniff"),
                    (b"cache-control", b"no-store"),
                ]
                logger.info(
                    "http_request",
                    extra={
                        "request_id": request_id,
                        "method": scope["method"],
                        "status": message["status"],
                        "duration_ms": round((perf_counter() - start) * 1000, 3),
                    },
                )
            await send(message)

        return await self.app(scope, replay, with_headers)


class JSONFormatter(logging.Formatter):
    def format(self, record):
        fields = {
            "level": record.levelname,
            "event": record.getMessage(),
            "service": __import__("os").getenv("DEPTRUST_SERVICE", "api"),
            "timestamp": __import__("datetime")
            .datetime.now(__import__("datetime").timezone.utc)
            .isoformat(),
        }
        for name in (
            "job_id",
            "request_id",
            "method",
            "status",
            "duration_ms",
            "scan_id",
            "dependency_count",
            "partial_failure",
            "error_type",
        ):
            if hasattr(record, name):
                fields[name] = getattr(record, name)
        return json.dumps(fields)


def configure_logging():
    if not logger.handlers:
        handler = logging.StreamHandler()
        handler.setFormatter(JSONFormatter())
        logger.addHandler(handler)
    logger.setLevel(logging.INFO)
    logger.propagate = False
