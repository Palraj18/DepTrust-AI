"""Submission and owner operations; PostgreSQL controls every authoritative transition."""

import asyncio
from uuid import UUID

from starlette.concurrency import run_in_threadpool

from ..errors import InputError
from .repository import SAFE_FIELDS

TERMINAL = {"completed", "completed_partial", "failed", "cancelled", "expired"}


class JobService:
    def __init__(self, repo, inputs, settings):
        self.repo = repo
        self.inputs = inputs
        self.settings = settings
        self.cache = None

    async def access(self, user):
        return await self.repo.access(user.user_id)

    async def rate(self, user, scope, limit):
        if (
            self.cache is not None
            and await self.cache.rate(user.user_id + ":" + scope, limit) is False
        ):
            raise InputError(
                "Request limit reached. Retry after one minute.",
                code="rate_limited",
                status=429,
            )
        result = await self.repo.command(
            "rate",
            user.user_id,
            data={"key": user.user_id + ":" + scope, "limit": limit},
        )
        if not result["allowed"]:
            raise InputError(
                "Request limit reached. Retry after one minute.",
                code="rate_limited",
                status=429,
            )

    def public(self, row):
        out = {k: v for k, v in row.items() if k in SAFE_FIELDS}
        out["can_retry"] = (
            row["state"] == "failed"
            and row.get("error_code")
            in {
                "transient_failure",
                "worker_shutdown",
                "scan_timeout",
                "lease_expired",
                "resource_limited",
            }
            and self.inputs.exists(row["user_id"], row["input_ref"])
        )
        return out

    async def submit(self, user, kind, payload, key):
        key = str(UUID(str(key)))
        await self.rate(user, "submit", 30)
        ref, sha = await run_in_threadpool(self.inputs.put, user.user_id, payload)
        try:
            row = await self.repo.command(
                "submit",
                user.user_id,
                data={
                    "kind": kind,
                    "key": key,
                    "sha256": sha,
                    "input_ref": ref,
                    "scan_name": payload.get("scan_name"),
                    "source_report_id": payload.get("report_id"),
                },
            )
        except InputError as exc:
            # A timeout may follow a successful commit: keep ambiguous inputs until TTL.
            if exc.status < 500:
                await run_in_threadpool(self.inputs.delete, user.user_id, ref)
            raise
        if row["input_ref"] != ref:
            await run_in_threadpool(self.inputs.delete, user.user_id, ref)
        return self.public(row)

    async def get(self, user, job):
        return self.public(await self.repo.command("get", user.user_id, str(job)))

    async def list(self, user, *, limit=100, offset=0, state="", query=""):
        return [
            self.public(r)
            for r in await self.repo.command(
                "list",
                user.user_id,
                data={"limit": limit, "offset": offset, "state": state, "query": query},
            )
        ]

    async def cancel(self, user, job):
        row = await self.repo.command("cancel", user.user_id, str(job))
        if row["state"] == "cancelled":
            await run_in_threadpool(self.inputs.delete, user.user_id, row["input_ref"])
        return self.public(row)

    async def retry(self, user, job):
        row = await self.repo.command("get", user.user_id, str(job))
        if not self.public(row)["can_retry"]:
            raise InputError(
                "Retry requires an available temporary input. Resubmit the original input.",
                code="job_not_retryable",
                status=409,
            )
        return self.public(await self.repo.command("retry", user.user_id, str(job)))

    async def cleanup(self):
        await self.repo.command("reconcile")
        for row in await self.repo.command("cleanup_inputs"):
            await run_in_threadpool(
                self.inputs.delete, row["user_id"], row["input_ref"]
            )
        await run_in_threadpool(self.inputs.cleanup_expired)

    async def relay(self):
        from .tasks import celery_app

        for job in await self.repo.command("deliveries"):
            try:
                await asyncio.to_thread(
                    celery_app.send_task,
                    "deptrust.execute",
                    args=[job],
                    serializer="json",
                    expires=3600,
                    retry=False,
                )
                await self.repo.command("delivered", job=job)
            except Exception:  # noqa: BLE001 - durable outbox remains pending; no raw broker errors
                return
