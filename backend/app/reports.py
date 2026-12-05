import csv
import io
import json
from datetime import timedelta

from .cache import BoundedCache
from .config import Settings
from .models import ScanReport, utcnow


class LocalReports:
    """Ephemeral local-process report retrieval; not authenticated user history."""

    def __init__(self, settings: Settings):
        self.settings = settings
        self.cache: BoundedCache[ScanReport] = BoundedCache(settings.max_reports, settings.max_report_bytes)

    def put(self, report: ScanReport) -> None:
        report.report_expires_at = utcnow() + timedelta(seconds=self.settings.report_ttl_seconds)
        self.cache.put(str(report.scan_id), report.model_copy(deep=True), self.settings.report_ttl_seconds,
                       len(report.model_dump_json().encode("utf-8")))

    def get(self, scan_id: str) -> ScanReport | None:
        report = self.cache.get(scan_id)
        return report.model_copy(deep=True) if report else None


def csv_cell(value: object) -> str:
    value = "" if value is None else str(value)
    # Prefix before trimming: whitespace can conceal spreadsheet formula operators.
    if value.startswith(("\t", "\r", "\n")) or value.lstrip().startswith(("=", "+", "-", "@")):
        value = "'" + value
    return value


def export_csv(report: ScanReport) -> str:
    stream = io.StringIO(newline="")
    writer = csv.writer(stream)
    writer.writerow(["scan_id", "scanned_at", "ecosystem", "package", "requested", "assessed_version",
                     "registry_state", "version_state", "advisory_state", "advisory_ids", "finding_type",
                     "severity", "explanation", "source_urls", "verified_at", "limitations", "recommendation",
                     "heuristic_score", "partial_failure", "ml_model_version", "ml_state", "ml_synthetic_variant_probability", "ml_shap_contributions", "scan_name"])
    for result in report.results:
        dep = result.dependency
        for finding in result.findings:
            writer.writerow([csv_cell(v) for v in [
                report.scan_id, report.scanned_at.isoformat(), dep.ecosystem.value, dep.name, dep.requested,
                result.vulnerabilities.assessed_version, result.registry.state, result.registry.version_state,
                result.vulnerabilities.state,
                ";".join(a.advisory_id for a in result.vulnerabilities.advisories), finding.finding_type,
                finding.severity, finding.explanation,
                ";".join(e.source_url for e in finding.evidence if e.source_url),
                ";".join(e.verified_at.isoformat() for e in finding.evidence), finding.confidence_limitations,
                finding.recommended_action, result.risk_score.value, result.partial_failure,
                (result.ml or {}).get('model_version'), (result.ml or {}).get('state'),
                (result.ml or {}).get('synthetic_variant_probability'),
                json.dumps(((result.ml or {}).get('shap') or {}).get('contributions', [])), report.scan_name,
            ]])
    return stream.getvalue()
