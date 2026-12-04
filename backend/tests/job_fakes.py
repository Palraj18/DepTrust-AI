"""Explicit in-memory fault/load fixtures. Never imported by the runtime application."""

import asyncio
from datetime import datetime, timedelta
from uuid import uuid4

from backend.app.auth import Identity
from backend.app.errors import InputError
from backend.app.models import ScanReport, utcnow


class FakeJobs:
    def __init__(self, history):
        self.rows = {}
        self.history = history
        self.lock = asyncio.Lock()
        self.disabled = set()
        self.fail = False
        self.slots = {}
        self.claims = 0
        self.cache_generation = 1

    async def access(self, user):
        if self.fail:
            raise InputError("Synthetic database outage", status=503)
        if user in self.disabled:
            raise InputError("Account disabled", status=403)
        return {"role": "user", "enabled": True}

    async def rpc(self, name, data):
        assert name == "deptrust_request_capacity"
        async with self.lock:
            token, owner = data["p_token"], data["p_user"]
            if data["p_release"]:
                self.slots.pop(token, None)
                return True
            if owner in self.slots.values() or len(self.slots) >= 2:
                return False
            self.slots[token] = owner
            return True

    async def command(self, op, user=None, job=None, data=None):
        data = data or {}
        if self.fail:
            raise InputError("Synthetic database outage", status=503)
        if user:
            await self.access(user)
        async with self.lock:
            if op == "access":
                return {"role": "user", "enabled": True}
            if op == "cache_generation":
                return {"generation": self.cache_generation}
            if op == "rate":
                return {"allowed": True}
            if op == "statistics":
                return {
                    "jobs": {
                        state: sum(r["state"] == state for r in self.rows.values())
                        for state in {r["state"] for r in self.rows.values()}
                    },
                    "available_workers": 1,
                }
            if op in {"reconcile", "worker_heartbeat"}:
                return {"ok": True}
            if op == "cleanup_inputs":
                return [
                    r.copy()
                    for r in self.rows.values()
                    if r["state"]
                    in {"completed", "completed_partial", "cancelled", "expired"}
                ]
            if op == "deliveries":
                return [
                    r["id"]
                    for r in self.rows.values()
                    if r["state"] in {"queued", "retrying"}
                ]
            if op == "delivered":
                return {}
            if op == "submit":
                for row in self.rows.values():
                    if row["user_id"] == user and row["idempotency_key"] == data["key"]:
                        if row["input_sha256"] != data["sha256"]:
                            raise InputError(
                                "Conflicting submission",
                                code="idempotency_conflict",
                                status=409,
                            )
                        return row.copy()
                if (
                    sum(
                        r["state"] in {"queued", "running", "retrying"}
                        and r["user_id"] == user
                        for r in self.rows.values()
                    )
                    >= 5
                ):
                    raise InputError("Queue full", status=429)
                if (
                    sum(
                        r["state"]
                        in {"queued", "running", "retrying", "cancellation_requested"}
                        for r in self.rows.values()
                    )
                    >= 100
                ):
                    raise InputError("Global fixture queue full", status=429)
                now = utcnow().isoformat()
                row = {
                    "id": str(uuid4()),
                    "user_id": user,
                    "kind": data["kind"],
                    "scan_name": data.get("scan_name"),
                    "idempotency_key": data["key"],
                    "input_ref": data["input_ref"],
                    "input_sha256": data["sha256"],
                    "state": "queued",
                    "stage": "queued",
                    "processed": 0,
                    "total": None,
                    "attempts": 0,
                    "version": 1,
                    "created_at": now,
                    "available_at": now,
                    "updated_at": now,
                    "expires_at": (utcnow() + timedelta(hours=1)).isoformat(),
                    "completed_at": None,
                    "report_id": None,
                    "source_report_id": data.get("source_report_id"),
                    "error_code": None,
                }
                self.rows[row["id"]] = row
                return row.copy()
            if op == "list":
                return [
                    r.copy()
                    for r in reversed(list(self.rows.values()))
                    if r["user_id"] == user
                ][:100]
            if op == "claim":
                active = [r for r in self.rows.values() if r["state"] == "running"]
                if len(active) >= 2:
                    return None
                for row in self.rows.values():
                    if (
                        row["state"] in {"queued", "retrying"}
                        and datetime.fromisoformat(row["available_at"]) <= utcnow()
                        and (job is None or row["id"] == job)
                        and not any(r["user_id"] == row["user_id"] for r in active)
                    ):
                        row.update(
                            state="running",
                            lease_token=str(uuid4()),
                            started_at=row.get("started_at") or utcnow().isoformat(),
                            worker_id=data["worker_id"],
                            attempts=row["attempts"] + 1,
                        )
                        self.claims += 1
                        return row.copy()
                return None
            row = self.rows.get(job)
            if not row or (user and row["user_id"] != user):
                raise InputError("Job not found", status=404)
            if op == "get":
                return row.copy()
            if op == "cancel":
                row["state"] = (
                    "cancellation_requested"
                    if row["state"] == "running"
                    else "cancelled"
                )
            elif op in {"progress", "finish", "error"}:
                if row.get("lease_token") != data.get("lease") or row["state"] not in {
                    "running",
                    "cancellation_requested",
                }:
                    return {"fenced": True}
                if (
                    row["state"] == "cancellation_requested"
                    or row["user_id"] in self.disabled
                ):
                    row.update(state="cancelled", lease_token=None)
                elif op == "progress":
                    row.update({k: data[k] for k in ("stage", "processed", "total")})
                elif op == "error":
                    row.update(
                        state="retrying"
                        if data["retry"] and row["attempts"] < 3
                        else "failed",
                        error_code=data["code"],
                        lease_token=None,
                        available_at=(
                            utcnow()
                            + timedelta(
                                seconds=60
                                if data["code"] == "resource_limited"
                                else 2 ** row["attempts"]
                            )
                        ).isoformat(),
                    )
                else:
                    if "report" in data:
                        report = ScanReport.model_validate(data["report"])
                        await self.history.save_verified(
                            Identity(row["user_id"], "", ""), report
                        )
                        row["report_id"] = row["id"]
                    row.update(
                        state="completed_partial"
                        if data.get("partial")
                        else "completed",
                        stage="completed",
                        completed_at=utcnow().isoformat(),
                        lease_token=None,
                    )
            else:
                raise AssertionError(op)
            row["version"] += 1
            return row.copy()


class FakeRedis:
    def __init__(self):
        self.values = {}
        self.ttls = {}
        self.fail = False

    def check(self):
        if self.fail:
            from redis.exceptions import ConnectionError

            raise ConnectionError("Synthetic cache outage")

    async def get(self, key):
        self.check()
        return self.values.get(key)

    async def set(self, key, value, ex=None, nx=False):
        self.check()
        if nx and key in self.values:
            return False
        self.values[key] = value
        self.ttls[key] = ex
        return True

    async def exists(self, key):
        self.check()
        return key in self.values

    async def eval(self, script, count, key, *args):
        self.check()
        if "INCR" in script:
            self.values[key] = self.values.get(key, 0) + 1
            return self.values[key]
        if self.values.get(key) == args[0]:
            del self.values[key]
            return 1
        return 0

    async def scan_iter(self, match, count):
        from fnmatch import fnmatch

        for key in list(self.values):
            if fnmatch(key, match):
                yield key

    async def delete(self, key):
        self.values.pop(key, None)

    async def aclose(self):
        pass
