"""Owner-aware in-memory test repository. Never selected by runtime config."""
from backend.app.models import utcnow


class FakeHistory:
    def __init__(self):
        self.rows = {}
        self.cache = None
        self.fail_writes = False

    async def save_verified(self, user, report):
        from backend.app.errors import InputError
        if self.fail_writes:
            raise InputError("Synthetic database outage", status=503)
        key = str(report.scan_id)
        saved_at = self.rows.get(key, {}).get("saved_at", utcnow().isoformat())
        copy = report.model_copy(deep=True)
        copy.persistence = {"status": "saved", "saved_at": saved_at}
        self.rows[key] = {"owner": user.user_id, "report": copy, "saved_at": saved_at}
        if self.cache:
            self.cache.put(copy)
        return {"saved_at": saved_at}

    async def get(self, user, scan_id):
        row = self.rows.get(scan_id)
        if not row or row["owner"] != user.user_id:
            return None
        report = self.cache.get(scan_id) if self.cache else row["report"].model_copy(deep=True)
        if report:
            report.report_expires_at = None
            report.retrieved_from_history = True
        return report

    async def list(self, user, *, limit=20, offset=0, query="", source="", category=""):
        own = [row for row in self.rows.values() if row["owner"] == user.user_id]
        if query:
            own = [r for r in own if any(query.lower() in x.dependency.name.lower() for x in r["report"].results)]
        if source:
            own = [r for r in own if r["report"].source_type == source]
        fields = {"vulnerable": "vulnerable_dependencies", "malicious": "reported_malicious_dependencies"}
        if category in fields:
            own = [r for r in own if getattr(r["report"].summary, fields[category]) > 0]
        if category == "missing":
            own = [r for r in own if r["report"].summary.registry.get("not_found_public", 0)]
        if category == "partial":
            own = [r for r in own if r["report"].partial_failure]
        own.sort(key=lambda r: r["report"].scanned_at, reverse=True)
        items = []
        for row in own[offset:offset + limit]:
            r = row["report"]
            items.append({"scan_id": str(r.scan_id), "scan_name": r.scan_name, "scanned_at": r.scanned_at.isoformat(), "saved_at": row["saved_at"],
                          "source_type": r.source_type, "strategy": r.strategy.value, "summary": r.summary.model_dump(),
                          "duration_ms": r.processing_duration_ms, "partial_failure": r.partial_failure})
        return {"items": items, "total": len(own), "offset": offset, "limit": limit}

    async def delete(self, user, scan_id):
        row = self.rows.get(scan_id)
        if not row or row["owner"] != user.user_id:
            return False
        del self.rows[scan_id]
        return True

    async def dashboard(self, user):
        history = await self.list(user)
        return {"metrics": {"totalScans": history["total"], "totalDependencies": sum(r["summary"]["total_dependencies"] for r in history["items"])},
                "recent_scans": history["items"][:5], "scope": "authenticated_saved_scans"}

    async def profile(self, user, update=None):
        return {"user_id": user.user_id, "email": user.email, "display_name": update.display_name if update else "", "preferences": update.preferences if update else {}}
