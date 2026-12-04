import asyncio
import hashlib
import logging
from collections import Counter, deque
from time import monotonic, perf_counter

from .config import Settings
from .engine import explain
from .errors import InputError
from .jobs.progress import progress as job_progress
from .models import (
    AdvisoryResult,
    Dependency,
    Ecosystem,
    Evidence,
    PackageResult,
    RegistryResult,
    ScanReport,
    ScanSummary,
    Strategy,
)
from .osv import OSVClient, deduplicate_advisories
from .registries import Registry, RegistryClient
from .reports import LocalReports
from .upstream import SafeHTTP, ScanBudget, scan_budget

logger = logging.getLogger("deptrust")


class Scanner:
    def __init__(self, http: SafeHTTP, settings: Settings):
        self.settings = settings
        self.registries: dict[Ecosystem, Registry] = {
            ecosystem: RegistryClient(http, ecosystem) for ecosystem in Ecosystem
        }
        self.osv = OSVClient(http)
        self.reports = LocalReports(settings)
        self.active_scans = 0
        self.starts: deque[float] = deque()

    def unknown(
        self, dependency: Dependency, reason: str, strategy: Strategy
    ) -> PackageResult:
        evidence = Evidence(source="scan_controller", details={"error": reason})
        registry = RegistryResult(
            state="unknown", version_state="unknown", error=reason, evidence=[evidence]
        )
        osv = AdvisoryResult(state="unknown", error=reason, evidence=[evidence])
        findings, score = explain(dependency, registry, osv, self.settings, strategy)
        return PackageResult(
            dependency=dependency,
            registry=registry,
            vulnerabilities=osv,
            findings=findings,
            risk_score=score,
            partial_failure=True,
        )

    async def scan_one(
        self,
        dependency: Dependency,
        strategy: Strategy,
        progress: dict[int, PackageResult],
        index: int,
        advisory_task=None,
    ) -> PackageResult:
        try:
            registry = await self.registries[dependency.ecosystem].verify(dependency)
            pending_osv = AdvisoryResult(
                state="unknown",
                error="scan_deadline",
                evidence=[
                    Evidence(
                        source="scan_controller", details={"error": "scan_deadline"}
                    )
                ],
            )
            pending_findings, pending_score = explain(
                dependency, registry, pending_osv, self.settings, strategy
            )
            progress[index] = PackageResult(
                dependency=dependency,
                registry=registry,
                vulnerabilities=pending_osv,
                findings=pending_findings,
                risk_score=pending_score,
                partial_failure=True,
            )
            if (
                dependency.reference_kind in {"unsupported", "local", "invalid"}
                or strategy == Strategy.registry_only
            ):
                osv = AdvisoryResult(state="not_checked")
            else:
                # Historical advisory evidence remains useful even if a version was removed.
                osv = (
                    (await asyncio.shield(advisory_task))[index]
                    if advisory_task
                    else await self.osv.query_exact(dependency)
                )
            findings, score = explain(
                dependency, registry, osv, self.settings, strategy
            )
            await job_progress("registry_and_advisories", increment=1)
            return PackageResult(
                dependency=dependency,
                registry=registry,
                vulnerabilities=osv,
                findings=findings,
                risk_score=score,
                partial_failure=registry.state == "unknown"
                or osv.error is not None
                or bool(registry.metadata.get("metadata_incomplete")),
            )
        except Exception as exc:  # noqa: BLE001 - preserve partial evidence when an independent package assessment fails
            logger.error(
                "dependency_assessment_failed", extra={"error_type": type(exc).__name__}
            )
            if index in progress:
                registry = progress[index].registry
                osv = AdvisoryResult(
                    state="unknown",
                    error="assessment_error",
                    evidence=[
                        Evidence(
                            source="scan_controller",
                            details={"error": "assessment_error"},
                        )
                    ],
                )
                findings, score = explain(
                    dependency, registry, osv, self.settings, strategy
                )
                return PackageResult(
                    dependency=dependency,
                    registry=registry,
                    vulnerabilities=osv,
                    findings=findings,
                    risk_score=score,
                    partial_failure=True,
                )
            return self.unknown(dependency, "assessment_error", strategy)

    async def scan(
        self,
        dependencies: list[Dependency],
        *,
        source_type: str,
        source_text: str,
        strategy: Strategy,
        ai_generated_origin: bool,
    ) -> ScanReport:
        if self.active_scans >= self.settings.max_active_scans:
            raise InputError(
                "Scanner is busy; retry shortly.", code="scanner_busy", status=429
            )
        now = monotonic()
        while self.starts and self.starts[0] <= now - 60:
            self.starts.popleft()
        if len(self.starts) >= self.settings.scans_per_minute:
            raise InputError(
                "Local scan rate limit reached; retry after one minute.",
                code="scan_rate_limited",
                status=429,
            )
        self.starts.append(now)
        self.active_scans += 1
        started = perf_counter()
        token = scan_budget.set(ScanBudget(self.settings.max_scan_upstream_bytes))
        tasks = []
        advisory_task = None
        progress: dict[int, PackageResult] = {}
        try:
            await job_progress("registry_and_advisories", total=len(dependencies))
            if (
                strategy != Strategy.registry_only
                and sum(
                    bool(d.exact_version)
                    and d.reference_kind not in {"invalid", "local", "unsupported"}
                    for d in dependencies
                )
                >= 8
            ):
                advisory_task = asyncio.create_task(self.osv.query_many(dependencies))
            tasks = [
                asyncio.create_task(
                    self.scan_one(dep, strategy, progress, i, advisory_task)
                )
                for i, dep in enumerate(dependencies)
            ]
            if tasks:
                _, pending = await asyncio.wait(
                    tasks, timeout=self.settings.scan_timeout_seconds
                )
            else:
                pending = set()
            for task in pending:
                task.cancel()
            if pending:
                await asyncio.gather(*pending, return_exceptions=True)
            results = [
                (
                    progress[i]
                    if i in progress
                    else self.unknown(dep, "scan_deadline", strategy)
                )
                if task in pending
                else task.result()
                for i, (dep, task) in enumerate(zip(dependencies, tasks))
            ]
            summary = ScanSummary(
                total_dependencies=len(results),
                total_declarations=sum(len(d.contexts) for d in dependencies),
                registry=dict(Counter(r.registry.state for r in results)),
                versions=dict(Counter(r.registry.version_state for r in results)),
                vulnerable_dependencies=sum(
                    any(not a.reported_malicious for a in r.vulnerabilities.advisories)
                    for r in results
                ),
                reported_malicious_dependencies=sum(
                    any(a.reported_malicious for a in r.vulnerabilities.advisories)
                    for r in results
                ),
                unique_advisories=len(
                    deduplicate_advisories(
                        [a for r in results for a in r.vulnerabilities.advisories]
                    )
                ),
                suspicious_findings=sum(
                    f.finding_type == "suspicious_indicator"
                    for r in results
                    for f in r.findings
                ),
                uncertain_findings=sum(
                    f.finding_type in {"insufficient_evidence", "version_unresolved"}
                    for r in results
                    for f in r.findings
                ),
                unsupported_dependencies=sum(
                    r.registry.state == "unsupported" for r in results
                ),
                partial_failures=sum(r.partial_failure for r in results),
            )
            warnings = [
                "Local-only, unauthenticated scanner. Reports are ephemeral and are not private multi-user history."
            ]
            if summary.partial_failures:
                warnings.append(
                    "Some service checks failed or exceeded their budget. Inspect partial results before acting."
                )
            if any(d.reference_kind in {"range", "unversioned"} for d in dependencies):
                warnings.append(
                    "Some declarations do not identify an exact version; their vulnerability coverage is unresolved."
                )
            if strategy == Strategy.registry_only:
                warnings.append(
                    "Registry-only baseline: advisory and heuristic checks were intentionally disabled."
                )
            report = ScanReport(
                strategy=strategy,
                ai_generated_origin=ai_generated_origin,
                source_type=source_type,
                source_sha256=hashlib.sha256(source_text.encode("utf-8")).hexdigest(),
                summary=summary,
                results=results,
                processing_duration_ms=round((perf_counter() - started) * 1000, 3),
                partial_failure=bool(summary.partial_failures),
                warnings=warnings,
            )
            self.reports.put(report)
            logger.info(
                "scan_completed",
                extra={
                    "scan_id": str(report.scan_id),
                    "dependency_count": len(results),
                    "duration_ms": report.processing_duration_ms,
                    "partial_failure": report.partial_failure,
                },
            )
            return report
        finally:
            if advisory_task is not None:
                if not advisory_task.done():
                    advisory_task.cancel()
                await asyncio.gather(advisory_task, return_exceptions=True)
            for task in tasks:
                if not task.done():
                    task.cancel()
            if tasks:
                await asyncio.gather(*tasks, return_exceptions=True)
            scan_budget.reset(token)
            self.active_scans -= 1
