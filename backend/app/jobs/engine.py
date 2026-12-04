"""Lease-fenced execution reuses scanner services; report effects commit once with job state."""

import asyncio
import logging
from datetime import UTC, datetime
from time import perf_counter

import httpx
from starlette.concurrency import run_in_threadpool

from ..auth import Identity
from ..errors import InputError
from ..ml.lifecycle import get_active_model
from ..ml.routes import NamingInput, assess, capacity
from ..models import ManifestScanRequest, ManualScanRequest, ScanReport, Strategy
from ..operations.metrics import JOB_TIME, JOBS, ML_TIME, SERVICE, WAIT
from ..parsers import parse_manifest, parse_manual
from ..project.github import snapshot
from ..project.pipeline import ProjectPipeline
from ..project.sbom import generate
from ..project.schema import ProjectRequest, RepositoryRequest
from .progress import observer, progress

logger = logging.getLogger("deptrust")


class StagedReports:
    """Never writes evidence before the final database lease/owner/cancel fence."""

    async def save(self, user, report):
        return report


class JobProgress:
    def __init__(self):
        self.stage = "validating"
        self.processed = 0
        self.total = None

    def update(self, stage, total=None, increment=0):
        if self.stage != stage:
            self.stage = stage
            self.processed = 0
            self.total = total
        if total is not None:
            self.total = total
        self.processed += increment

    def payload(self, lease):
        return {
            "lease": lease,
            "stage": self.stage,
            "processed": self.processed,
            "total": self.total,
        }


async def owned_report(app, owner, scan_id):
    repo = app.state.jobs.repo
    response = await repo.client.get(
        repo.settings.supabase_url + "/rest/v1/scan_reports",
        headers={"apikey": repo.settings.supabase_secret_key.get_secret_value()},
        params={
            "id": "eq." + str(scan_id),
            "user_id": "eq." + owner,
            "select": "report",
            "limit": "1",
        },
    )
    if not response.is_success:
        raise InputError("Private report storage unavailable.", status=503)
    rows = response.json()
    if not rows:
        raise InputError(
            "Original report is no longer available.",
            code="report_not_found",
            status=404,
        )
    return ScanReport.model_validate(rows[0]["report"])


async def execute_input(app, row, payload):
    kind = row["kind"]
    settings = app.state.settings
    user = Identity(row["user_id"], "", "")
    await progress("validating")
    if kind in {"manual", "manifest"}:
        body = (
            ManualScanRequest.model_validate(payload)
            if kind == "manual"
            else ManifestScanRequest.model_validate(payload)
        )
        await progress("extracting_dependencies")
        deps = (
            parse_manual(body.packages, settings)
            if kind == "manual"
            else parse_manifest(body.manifest_type, body.content, settings)
        )
        report = await app.state.scanner.scan(
            deps,
            source_type="manual" if kind == "manual" else body.manifest_type,
            source_text=body.model_dump_json(),
            strategy=body.strategy,
            ai_generated_origin=body.ai_generated_origin,
        )
        report.scan_name = body.scan_name
        if report.strategy == Strategy.hybrid:
            await progress("ml_inference", total=len(report.results))
            async with capacity:
                model = get_active_model()
                for result in report.results:
                    if result.dependency.reference_kind not in {
                        "invalid",
                        "local",
                        "unsupported",
                    }:
                        start = perf_counter()
                        result.ml = await run_in_threadpool(
                            model.predict,
                            result.dependency.ecosystem.value,
                            result.dependency.name,
                            False,
                        )
                        ML_TIME.labels(SERVICE, "inference").observe(
                            perf_counter() - start
                        )
                    await progress("ml_inference", increment=1)
        return report, None
    if kind in {"project", "github"}:
        pipe = ProjectPipeline(app.state.scanner, StagedReports(), settings)
        repository = None
        if kind == "github":
            body = RepositoryRequest.model_validate(payload)
            await progress("fetching_public_repository")
            files, repository = await snapshot(body.url, body.ref, settings)
            options = body.model_dump()
            source_type = "github"
            archive = None
        else:
            body = ProjectRequest.model_validate(
                {
                    k: v
                    for k, v in payload.items()
                    if k not in {"source_type", "archive"}
                }
            )
            files = [f.model_dump() for f in body.files]
            options = body.model_dump(exclude={"files"})
            source_type = payload.get(
                "source_type",
                {
                    "source": "source_code",
                    "manifest": "manifest",
                    "lockfile": "lockfile",
                }.get(body.mode, "files"),
            )
            archive = payload.get("archive")
        return await pipe.run(
            user,
            files,
            options,
            kind=source_type,
            repository=repository,
            archive=archive,
        ), None
    report = await owned_report(app, user.user_id, payload["report_id"])
    if kind == "sbom":
        await progress("generating_sbom")
        return None, await run_in_threadpool(generate, report)
    index = payload["result_index"]
    if not 0 <= index < len(report.results):
        raise InputError("Package index unavailable.", status=422)
    dep = report.results[index].dependency
    await progress("shap_explanation")
    start = perf_counter()
    result = await assess(
        NamingInput(ecosystem=dep.ecosystem.value, name=dep.name), user, True
    )
    ML_TIME.labels(SERVICE, "shap").observe(perf_counter() - start)
    return None, {
        "assessment": result,
        "original_report_changed": False,
        "report_id": payload["report_id"],
        "result_index": index,
    }


async def run_claimed(app, row):
    jobs = app.state.jobs
    repo = jobs.repo
    state = JobProgress()
    lease = row["lease_token"]
    job_id = row["id"]
    start = perf_counter()
    WAIT.labels(SERVICE).observe(
        max(
            0,
            (
                datetime.now(UTC) - datetime.fromisoformat(row["created_at"])
            ).total_seconds(),
        )
    )
    token = observer.set(state)

    async def run():
        payload = await run_in_threadpool(
            jobs.inputs.read, row["user_id"], row["input_ref"], row["input_sha256"]
        )
        return await execute_input(app, row, payload)

    task = asyncio.create_task(run())

    async def renew():
        while not task.done():
            current = await repo.command(
                "progress", job=job_id, data=state.payload(lease)
            )
            if current.get("fenced") or current.get("state") == "cancelled":
                task.cancel()
                return
            await asyncio.sleep(5)

    heartbeat = asyncio.create_task(renew())
    try:
        async with asyncio.timeout(app.state.settings.job_timeout_seconds):
            # Any heartbeat failure cancels execution; never publishes with an uncertain lease.
            done, _ = await asyncio.wait(
                [task, heartbeat], return_when=asyncio.FIRST_COMPLETED
            )
            if heartbeat in done:
                await heartbeat
                if not task.done():
                    task.cancel()
            report, result = await task
            await progress("saving_report")
            data = {"lease": lease, "partial": bool(report and report.partial_failure)}
            if report:
                report.scan_id = __import__("uuid").UUID(job_id)
                report.report_expires_at = None
                report.warnings = [
                    w
                    for w in report.warnings
                    if not w.startswith("Local-only, unauthenticated scanner.")
                ]
                data["report"] = report.model_dump(
                    mode="json", exclude={"persistence", "retrieved_from_history"}
                )
            if result is not None:
                data["result"] = result
            finished = await repo.command("finish", job=job_id, data=data)
            if finished.get("state") in {"completed", "completed_partial"}:
                JOBS.labels(SERVICE, finished["state"]).inc()
                await run_in_threadpool(
                    jobs.inputs.delete, row["user_id"], row["input_ref"]
                )
    except asyncio.CancelledError:
        # Handles cooperative user cancel and process shutdown without killing shared workers.
        await repo.command(
            "error",
            job=job_id,
            data={"lease": lease, "code": "worker_shutdown", "retry": True},
        )
        JOBS.labels(SERVICE, "interrupted").inc()
    except Exception as exc:  # noqa: BLE001 - untrusted/network boundary, log type only
        transient = (
            isinstance(exc, (TimeoutError, httpx.HTTPError))
            or isinstance(exc, InputError)
            and exc.status >= 500
        )
        code = (
            "scan_timeout"
            if isinstance(exc, TimeoutError)
            else "input_expired"
            if isinstance(exc, InputError) and exc.code == "input_expired"
            else "transient_failure"
            if transient
            else "invalid_input"
        )
        await repo.command(
            "error", job=job_id, data={"lease": lease, "code": code, "retry": transient}
        )
        JOBS.labels(SERVICE, "retrying" if transient else "failed").inc()
        logger.warning(
            "job_attempt_failed",
            extra={"job_id": job_id, "error_type": type(exc).__name__},
        )
        if not transient:
            await run_in_threadpool(
                jobs.inputs.delete, row["user_id"], row["input_ref"]
            )
    finally:
        task.cancel()
        heartbeat.cancel()
        await asyncio.gather(task, heartbeat, return_exceptions=True)
        JOB_TIME.labels(SERVICE).observe(perf_counter() - start)
        observer.reset(token)
