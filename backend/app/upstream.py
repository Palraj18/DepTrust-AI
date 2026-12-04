"""Fixed-origin, bounded, retrying JSON transport. No artifact downloads."""

import asyncio
import copy
import hashlib
import json
import math
import random
from contextvars import ContextVar
from dataclasses import dataclass
from datetime import UTC, datetime
from email.utils import parsedate_to_datetime
from time import perf_counter

import httpx

from .cache import BoundedCache
from .config import Settings
from .models import Evidence, utcnow

TRUSTED_HOSTS = {"registry.npmjs.org", "pypi.org", "api.osv.dev"}


@dataclass
class ScanBudget:
    remaining: int


scan_budget: ContextVar[ScanBudget | None] = ContextVar("scan_budget", default=None)


@dataclass
class JsonResult:
    data: dict | None
    evidence: Evidence
    error: str | None = None
    size: int = 0

    @property
    def ok(self) -> bool:
        return self.error is None and self.data is not None


class SafeHTTP:
    def __init__(self, client: httpx.AsyncClient, settings: Settings):
        self.distributed_cache = None
        self.client = client
        self.settings = settings
        self.semaphore = asyncio.Semaphore(settings.max_concurrency)
        self.cache: BoundedCache[JsonResult] = BoundedCache(
            settings.cache_max_entries, settings.cache_max_bytes
        )

    def _retry_delay(self, attempt: int, header: str | None) -> float | None:
        if header:
            try:
                delay = float(header)
            except ValueError:
                try:
                    delay = (
                        parsedate_to_datetime(header) - datetime.now(UTC)
                    ).total_seconds()
                except (ValueError, TypeError, OverflowError):
                    delay = self.settings.retry_base_seconds
            if not math.isfinite(delay) or delay > self.settings.max_retry_wait_seconds:
                return None  # Do not retry before a server's long Retry-After.
            return max(0, delay)
        return min(
            self.settings.max_retry_wait_seconds,
            self.settings.retry_base_seconds * (2**attempt) + random.uniform(0, 0.05),
        )

    async def json(
        self,
        method: str,
        url: str,
        *,
        payload: dict | None = None,
        bypass_cache: bool = False,
    ) -> JsonResult:
        from .operations.metrics import EXTERNAL, EXTERNAL_ERRORS, SERVICE

        parsed = httpx.URL(url)
        if parsed.host not in TRUSTED_HOSTS or parsed.scheme != "https":
            raise ValueError("Upstream origin is not permitted")
        key = method + url + json.dumps(payload, sort_keys=True)
        shared = self.distributed_cache
        started = perf_counter()
        if shared is not None and not bypass_cache:
            hit = await shared.get(key)
            if hit is not None and hit.evidence.source_url == url:
                return hit
            async with shared.singleflight(key):
                hit = await shared.get(key)
                if hit is not None and hit.evidence.source_url == url:
                    return hit
                result = await self._json(
                    method, url, payload=payload, bypass_cache=bypass_cache
                )
                await shared.put(key, result)
        else:
            result = await self._json(
                method, url, payload=payload, bypass_cache=bypass_cache
            )
        if not result.evidence.cached:
            EXTERNAL.labels(SERVICE, parsed.host).observe(perf_counter() - started)
            if result.error:
                EXTERNAL_ERRORS.labels(SERVICE, parsed.host, result.error).inc()
        return result

    async def _json(
        self,
        method: str,
        url: str,
        *,
        payload: dict | None = None,
        bypass_cache: bool = False,
    ) -> JsonResult:
        parsed = httpx.URL(url)
        if (
            parsed.scheme != "https"
            or parsed.host not in TRUSTED_HOSTS
            or parsed.port not in (None, 443)
            or parsed.username
            or parsed.password
        ):
            raise ValueError("Upstream origin is not permitted")
        key = method + url + json.dumps(payload, sort_keys=True)
        if not bypass_cache:
            hit = self.cache.get(key)
            if hit is not None:
                hit = copy.deepcopy(hit)
                hit.evidence.cached = True
                hit.evidence.cache_age_seconds = max(
                    0, (utcnow() - hit.evidence.verified_at).total_seconds()
                )
                return hit
        result = None
        for attempt in range(self.settings.max_retries + 1):
            evidence = Evidence(source=parsed.host, source_url=url)
            budget = scan_budget.get()
            if budget is not None and budget.remaining <= 0:
                return JsonResult(None, evidence, "scan_io_budget_exceeded")
            retry_after = None
            try:
                # Covers semaphore wait, connect, body streaming and slow-trickle responses.
                async with asyncio.timeout(self.settings.http_timeout_seconds):
                    async with self.semaphore:  # noqa: SIM117 - keep scan deadline and admission scopes explicit
                        async with self.client.stream(
                            method,
                            url,
                            json=payload,
                            follow_redirects=False,
                            timeout=self.settings.http_timeout_seconds,
                        ) as response:
                            evidence.http_status = response.status_code
                            retry_after = response.headers.get("retry-after")
                            chunks = bytearray()
                            async for chunk in response.aiter_bytes():
                                budget = scan_budget.get()
                                if budget is not None:
                                    budget.remaining -= len(chunk)
                                    if budget.remaining < 0:
                                        return JsonResult(
                                            None, evidence, "scan_io_budget_exceeded"
                                        )
                                if (
                                    len(chunks) + len(chunk)
                                    > self.settings.max_upstream_bytes
                                ):
                                    return JsonResult(
                                        None, evidence, "response_too_large"
                                    )
                                chunks.extend(chunk)
                            evidence.response_sha256 = hashlib.sha256(
                                chunks
                            ).hexdigest()
                            if response.status_code == 404:
                                result = JsonResult(
                                    None, evidence, "not_found", len(chunks)
                                )
                            elif response.status_code == 429:
                                result = JsonResult(
                                    None, evidence, "rate_limited", len(chunks)
                                )
                            elif 300 <= response.status_code < 400:
                                result = JsonResult(
                                    None, evidence, "redirect_blocked", len(chunks)
                                )
                            elif response.status_code != 200:
                                result = JsonResult(
                                    None, evidence, "upstream_failure", len(chunks)
                                )
                            else:
                                try:
                                    if (
                                        "json"
                                        not in response.headers.get(
                                            "content-type", ""
                                        ).lower()
                                    ):
                                        raise ValueError("Expected JSON")
                                    data = json.loads(chunks)
                                    if not isinstance(data, dict):
                                        raise TypeError("Expected object")
                                    result = JsonResult(
                                        data, evidence, size=len(chunks)
                                    )
                                except (
                                    ValueError,
                                    TypeError,
                                    UnicodeError,
                                    RecursionError,
                                ):
                                    result = JsonResult(
                                        None, evidence, "invalid_response", len(chunks)
                                    )
            except (httpx.TimeoutException, TimeoutError):
                result = JsonResult(None, evidence, "timeout")
            except httpx.HTTPError:
                result = JsonResult(None, evidence, "network_error")
            assert result is not None
            result.evidence.details["attempts"] = attempt + 1
            retryable = result.error in {
                "timeout",
                "network_error",
                "rate_limited",
            } or (
                result.evidence.http_status is not None
                and result.evidence.http_status >= 500
            )
            if not retryable or attempt == self.settings.max_retries:
                break
            delay = self._retry_delay(attempt, retry_after)
            if delay is None:
                break
            await asyncio.sleep(delay)
        assert result is not None
        # Only successful JSON responses are cached; failures/absence never masquerade as success.
        if result.ok:
            self.cache.put(
                key, copy.deepcopy(result), self.settings.cache_ttl_seconds, result.size
            )
        return result
