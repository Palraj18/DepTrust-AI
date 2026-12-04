"""Authenticated scan persistence and owner-scoped unsaved-result recovery."""

from dataclasses import dataclass
from datetime import timedelta

from .auth import Identity
from .cache import BoundedCache
from .config import Settings
from .database import HistoryRepository
from .errors import InputError
from .models import ScanReport, utcnow


@dataclass
class UnsavedReport:
    user_id: str
    report: ScanReport


class PrivateScans:
    def __init__(self, history: HistoryRepository, settings: Settings):
        self.history = history
        self.settings = settings
        self.unsaved: BoundedCache[UnsavedReport] = BoundedCache(settings.max_reports, settings.max_report_bytes)

    async def save(self, user: Identity, report: ScanReport) -> ScanReport:
        if report.persistence.get('status') == 'saved':
            return report  # An immutable existing snapshot never needs rewriting for new optional fields.
        report.report_expires_at = None
        report.warnings = [w for w in report.warnings if not w.startswith(("Local-only, unauthenticated scanner.", "Scan completed, but saving could not be confirmed."))]
        try:
            saved = await self.history.save_verified(user, report)
            report.persistence = {"status": "saved", "saved_at": saved["saved_at"]}
            self.unsaved._remove(user.user_id + ":" + str(report.scan_id))
        except (InputError, ValueError, TypeError, KeyError):
            report.report_expires_at = utcnow() + timedelta(seconds=self.settings.report_ttl_seconds)
            report.persistence = {"status": "failed", "message": "Scan completed, but saving could not be confirmed. Download a copy or retry saving while this server is running."}
            report.warnings.append(report.persistence["message"])
            self.unsaved.put(user.user_id + ":" + str(report.scan_id), UnsavedReport(user.user_id, report.model_copy(deep=True)),
                             self.settings.report_ttl_seconds, len(report.model_dump_json().encode("utf-8")))
        return report

    async def get(self, user: Identity, scan_id: str) -> ScanReport:
        # Only owner-scoped failed reports may use local fallback; ordinary successful
        # history reads always go through the caller's JWT/RLS on Supabase.
        local = self.unsaved.get(user.user_id + ":" + scan_id)
        if local and local.user_id == user.user_id:
            return local.report.model_copy(deep=True)
        report = await self.history.get(user, scan_id)
        if not report:
            raise InputError("Report was not found in your account.", code="report_not_found", status=404)
        return report
