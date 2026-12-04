"""PostgREST access: user JWTs for reads/deletes, server key for verified writes only."""

import re
from typing import Protocol

import httpx

from .auth import Identity
from .config import Settings
from .errors import InputError
from .models import ProfileUpdate, ScanReport


class HistoryRepository(Protocol):
    async def save_verified(self, user: Identity, report: ScanReport) -> dict: ...
    async def get(self, user: Identity, scan_id: str) -> ScanReport | None: ...
    async def list(self, user: Identity, *, limit: int, offset: int, query: str, source: str, category: str) -> dict: ...
    async def delete(self, user: Identity, scan_id: str) -> bool: ...
    async def dashboard(self, user: Identity) -> dict: ...
    async def profile(self, user: Identity, update: ProfileUpdate | None = None) -> dict: ...


class SupabaseHistory:
    def __init__(self, client: httpx.AsyncClient, settings: Settings):
        self.client = client
        self.settings = settings

    async def request(self, user: Identity, method: str, endpoint: str, *, params=None, payload=None,
                      writer=False, prefer="return=representation") -> httpx.Response:
        key = (self.settings.supabase_secret_key if writer else self.settings.supabase_publishable_key).get_secret_value()
        if not key:
            raise InputError("Private scan storage is not configured.", code="storage_not_configured", status=503)
        headers = {"apikey": key, "Prefer": prefer, "Content-Type": "application/json"}
        if not writer:
            headers["Authorization"] = "Bearer " + user.access_token
        try:
            # Modern secret keys are supplied as apikey, never as bearer JWTs.
            # No retry of ambiguous writes here; the store RPC is idempotent on scan ID.
            response = await self.client.request(method, self.settings.supabase_url + "/rest/v1/" + endpoint,
                                                 headers=headers, params=params, json=payload)
            if response.status_code in {401, 403}:
                raise InputError("Your session or database permissions could not be verified.", code="storage_access_denied", status=403)
            if response.status_code >= 400:
                raise InputError("Private scan storage is temporarily unavailable. Your scan may not have been saved.",
                                 code="storage_unavailable", status=503)
            return response
        except httpx.HTTPError:
            raise InputError("Private scan storage is temporarily unavailable. Your scan may not have been saved.",
                             code="storage_unavailable", status=503) from None

    async def save_verified(self, user: Identity, report: ScanReport) -> dict:
        snapshot = report.model_dump(mode="json", exclude={"persistence", "retrieved_from_history"})
        snapshot["report_expires_at"] = None
        response = await self.request(user, "POST", "rpc/store_verified_scan", writer=True,
                                      payload={"p_user_id": user.user_id, "p_report": snapshot})
        return response.json()

    async def get(self, user: Identity, scan_id: str) -> ScanReport | None:
        response = await self.request(user, "GET", "scan_reports", params={
            "id": "eq." + scan_id, "user_id": "eq." + user.user_id, "select": "report,saved_at", "limit": "1"})
        rows = response.json()
        if not rows:
            return None
        report = ScanReport.model_validate(rows[0]["report"])
        report.persistence = {"status": "saved", "saved_at": rows[0]["saved_at"]}
        report.retrieved_from_history = True
        report.report_expires_at = None
        return report

    async def list(self, user: Identity, *, limit=20, offset=0, query="", source="", category="") -> dict:
        params = {"user_id": "eq." + user.user_id,
                  "select": "id,scan_name:report->>scan_name,scanned_at,saved_at,source_type,strategy,summary,duration_ms,partial_failure",
                  "order": "scanned_at.desc,id.desc", "limit": str(limit), "offset": str(offset)}
        if query:
            if not re.fullmatch(r"[A-Za-z0-9@._/ -]{1,128}", query):
                raise InputError("Search using package names, letters, numbers, dots, dashes or slashes.")
            params["search_text"] = "ilike.*" + query.replace("_", r"\_") + "*"
        if source:
            params["source_type"] = "eq." + source
        if category == "vulnerable":
            params["vulnerable_count"] = "gt.0"
        elif category == "malicious":
            params["malicious_count"] = "gt.0"
        elif category == "missing":
            params["missing_count"] = "gt.0"
        elif category == "partial":
            params["partial_failure"] = "eq.true"
        response = await self.request(user, "GET", "scan_reports", params=params,
                                      prefer="count=exact")
        rows = response.json()
        for row in rows:
            row["scan_id"] = row.pop("id")
        total = response.headers.get("content-range", "*/0").rsplit("/", 1)[-1]
        return {"items": rows, "total": int(total) if total.isdigit() else len(rows), "limit": limit, "offset": offset}

    async def delete(self, user: Identity, scan_id: str) -> bool:
        response = await self.request(user, "DELETE", "scan_reports", params={
            "id": "eq." + scan_id, "user_id": "eq." + user.user_id, "select": "id"})
        return bool(response.json())

    async def dashboard(self, user: Identity) -> dict:
        response = await self.request(user, "POST", "rpc/my_scan_statistics", payload={})
        metrics = response.json()
        recent = await self.list(user, limit=5)
        return {"metrics": metrics, "recent_scans": recent["items"], "scope": "authenticated_saved_scans"}

    async def profile(self, user: Identity, update: ProfileUpdate | None = None) -> dict:
        if update:
            try:
                update.validate_preferences(update.preferences)
            except ValueError:
                raise InputError("Display preferences are invalid.") from None
            response = await self.request(user, "POST", "rpc/update_my_profile", payload={
                "p_display_name": update.display_name, "p_preferences": update.preferences})
            row = response.json()
            if isinstance(row, list):
                row = row[0]
        else:
            response = await self.request(user, "GET", "profiles", params={"user_id": "eq." + user.user_id,
                                                                        "select": "user_id,display_name,preferences,created_at,updated_at"})
            rows = response.json()
            row = rows[0] if rows else {"user_id": user.user_id, "display_name": "", "preferences": {}}
        return {**row, "email": user.email}
