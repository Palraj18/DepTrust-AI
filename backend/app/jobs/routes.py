"""Owner-authenticated queued intake, fetch SSE, administration and protected metrics."""

import asyncio
import json
import secrets
from time import monotonic
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, Form, Header, Query, Request, UploadFile
from fastapi.responses import Response, StreamingResponse
from pydantic import BaseModel, Field

from ..auth import Identity, require_user
from ..errors import InputError
from ..models import ManifestScanRequest, ManualScanRequest, ScanName, Strategy
from ..operations.metrics import QUEUE, WORKERS, scrape
from ..parsers import parse_manifest, parse_manual
from ..project.routes import read_uploads
from ..project.schema import ProjectRequest, RepositoryRequest
from .service import TERMINAL

router = APIRouter(tags=["Background jobs and operations"])
User = Annotated[Identity, Depends(require_user)]
Key = Annotated[UUID | None, Header(alias="Idempotency-Key")]


def service(request):
    current = request.app.state.jobs
    if current is None:
        raise InputError(
            "Apply and enable durable job configuration first.",
            code="jobs_not_configured",
            status=503,
        )
    return current


async def require_admin(request: Request, user: User):
    if (await service(request).access(user))["role"] != "admin":
        raise InputError(
            "Administrator access required.", code="admin_required", status=403
        )
    return user


@router.get("/api/v1/operations/capabilities")
async def capabilities(request: Request):
    return {
        "jobs_enabled": request.app.state.settings.jobs_enabled,
        "streaming": "authenticated_fetch_sse",
        "synchronous_apis_preserved": True,
    }


@router.post("/api/v1/jobs/manual", status_code=202)
async def manual(
    body: ManualScanRequest, request: Request, user: User, idempotency_key: Key = None
):
    parse_manual(body.packages, request.app.state.settings)
    return await service(request).submit(
        user, "manual", body.model_dump(mode="json"), idempotency_key or uuid4()
    )


@router.post("/api/v1/jobs/manifest", status_code=202)
async def manifest(
    body: ManifestScanRequest, request: Request, user: User, idempotency_key: Key = None
):
    parse_manifest(body.manifest_type, body.content, request.app.state.settings)
    return await service(request).submit(
        user, "manifest", body.model_dump(mode="json"), idempotency_key or uuid4()
    )


@router.post("/api/v1/jobs/project", status_code=202)
async def project(
    body: ProjectRequest, request: Request, user: User, idempotency_key: Key = None
):
    if len(body.files) > request.app.state.settings.project_max_files:
        raise InputError("Too many files.", status=413)
    return await service(request).submit(
        user, "project", body.model_dump(mode="json"), idempotency_key or uuid4()
    )


@router.post("/api/v1/jobs/github", status_code=202)
async def github(
    body: RepositoryRequest, request: Request, user: User, idempotency_key: Key = None
):
    from ..project.github import repository_identity

    repository_identity(body.url)
    await service(request).rate(user, "github", 10)
    return await service(request).submit(
        user, "github", body.model_dump(mode="json"), idempotency_key or uuid4()
    )


@router.post("/api/v1/jobs/uploads", status_code=202)
async def uploads(
    request: Request,
    user: User,
    files: Annotated[list[UploadFile], File()],
    strategy: Annotated[Strategy, Form()] = Strategy.hybrid,
    scan_name: Annotated[ScanName | None, Form()] = None,
    language: Annotated[
        Literal["auto", "javascript", "typescript", "python"], Form()
    ] = "auto",
    idempotency_key: Key = None,
):
    content, archive = await read_uploads(files, request.app.state.settings, language)
    data = ProjectRequest(
        files=content, strategy=strategy, scan_name=scan_name
    ).model_dump(mode="json")
    data.update(
        source_type="project_zip" if archive is not None else "files", archive=archive
    )
    return await service(request).submit(
        user, "project", data, idempotency_key or uuid4()
    )


@router.post("/api/v1/jobs/manifest-upload", status_code=202)
async def manifest_upload(
    request: Request,
    user: User,
    file: Annotated[UploadFile, File()],
    manifest_type: Annotated[Literal["package.json", "requirements.txt"], Form()],
    strategy: Annotated[Strategy, Form()] = Strategy.hybrid,
    ai_generated_origin: Annotated[bool, Form()] = False,
    scan_name: Annotated[ScanName | None, Form()] = None,
    idempotency_key: Key = None,
):
    try:
        raw = await file.read(request.app.state.settings.max_manifest_bytes + 1)
    finally:
        await file.close()
    if len(raw) > request.app.state.settings.max_manifest_bytes:
        raise InputError("Manifest too large.", status=413)
    try:
        content = raw.decode("utf-8-sig")
    except UnicodeError:
        raise InputError("Manifest must be UTF-8.", status=422) from None
    data = ManifestScanRequest(
        manifest_type=manifest_type,
        content=content,
        strategy=strategy,
        ai_generated_origin=ai_generated_origin,
        scan_name=scan_name,
    )
    parse_manifest(manifest_type, content, request.app.state.settings)
    return await service(request).submit(
        user, "manifest", data.model_dump(mode="json"), idempotency_key or uuid4()
    )


class ArtifactInput(BaseModel):
    report_id: UUID
    result_index: int = Field(0, ge=0, le=499)


@router.post("/api/v1/jobs/artifacts/{kind}", status_code=202)
async def artifact(
    kind: Literal["sbom", "explain"],
    body: ArtifactInput,
    request: Request,
    user: User,
    idempotency_key: Key = None,
):
    await request.app.state.private_scans.get(user, str(body.report_id))
    return await service(request).submit(
        user, kind, body.model_dump(mode="json"), idempotency_key or uuid4()
    )


@router.get("/api/v1/jobs")
async def jobs(
    request: Request,
    user: User,
    state: str = Query("", max_length=30),
    q: str = Query("", max_length=80),
    limit: int = Query(100, ge=1, le=100),
    offset: int = Query(0, ge=0, le=10000),
):
    rows = await service(request).list(
        user, limit=limit, offset=offset, state=state, query=q
    )
    return {
        "items": [
            r
            for r in rows
            if (not state or r["state"] == state)
            and (not q or q.casefold() in (r.get("scan_name") or r["id"]).casefold())
        ],
        "limit": limit,
        "offset": offset,
        "has_more": len(rows) == limit,
        "note": "Owned jobs; completed private reports remain in scan history.",
    }


@router.get("/api/v1/jobs/{job_id}")
async def job(job_id: UUID, request: Request, user: User):
    return await service(request).get(user, job_id)


@router.post("/api/v1/jobs/{job_id}/cancel")
async def cancel(job_id: UUID, request: Request, user: User):
    return await service(request).cancel(user, job_id)


@router.post("/api/v1/jobs/{job_id}/retry", status_code=202)
async def retry(job_id: UUID, request: Request, user: User):
    return await service(request).retry(user, job_id)


@router.get("/api/v1/jobs/{job_id}/result")
async def result(job_id: UUID, request: Request, user: User):
    return await service(request).repo.command("result", user.user_id, str(job_id))


@router.get("/api/v1/jobs/{job_id}/events")
async def events(job_id: UUID, request: Request, user: User):
    current = await service(request).get(user, job_id)

    async def stream():
        row = current
        last = -1
        start = monotonic()
        while monotonic() - start < 45:
            if await request.is_disconnected():
                return
            if row["version"] != last:
                yield (
                    "id: "
                    + str(row["version"])
                    + "\nevent: state\ndata: "
                    + json.dumps(row)
                    + "\n\n"
                )
                last = row["version"]
            else:
                yield ": heartbeat\n\n"
            if row["state"] in TERMINAL:
                return
            await asyncio.sleep(3)
            try:
                await service(request).access(user)
                row = await service(request).get(user, job_id)
            except InputError:
                yield 'event: unavailable\ndata: {"reconnect":true}\n\n'
                return

    return StreamingResponse(
        stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )


@router.get("/api/v1/operations/access")
async def access(request: Request, user: User):
    return await service(request).access(user)


@router.get("/api/v1/operations/health")
async def operational_health(request: Request, user: User):
    from ..operations.health import readiness

    data = await readiness(request.app)
    return {
        "database": data["database"],
        "worker_available": data["worker"],
        "redis_cache": data["cache"],
        "redis_optional": True,
        "model_available": data["model"],
    }


@router.get("/api/v1/operations/public-config")
async def public_config(request: Request):
    settings = request.app.state.settings
    return {
        "url": settings.supabase_url,
        "publishable_key": settings.supabase_publishable_key.get_secret_value(),
    }


@router.get("/api/v1/live")
async def live():
    return {"live": True}


@router.get("/api/v1/ready")
async def ready(request: Request):
    from ..operations.health import readiness

    data = await readiness(request.app)
    return Response(
        json.dumps(data),
        status_code=200 if data["ready"] else 503,
        media_type="application/json",
    )


@router.get("/api/v1/admin/{view}")
async def admin_view(
    view: Literal["overview", "users", "jobs", "audit"],
    request: Request,
    user: Annotated[Identity, Depends(require_admin)],
    q: str = Query("", max_length=100),
):
    data = await service(request).repo.admin(user.user_id, view, data={"query": q})
    if view == "overview":
        from ..operations.metrics import operational_snapshot

        data["telemetry"] = operational_snapshot()
    return data


class AdminAction(BaseModel):
    target: UUID
    confirmed: bool = False
    role: Literal["user", "admin"] | None = None


@router.post("/api/v1/admin/actions/{action}")
async def admin_action(
    action: Literal["role", "disable", "enable", "cancel", "retry"],
    body: AdminAction,
    request: Request,
    user: Annotated[Identity, Depends(require_admin)],
):
    if not body.confirmed:
        raise InputError(
            "Confirm this administrative change.",
            code="confirmation_required",
            status=422,
        )
    if action == "role" and body.role is None:
        raise InputError("Choose a valid role.", code="invalid_role", status=422)
    if action == "retry":
        original = await service(request).repo.admin(
            user.user_id, "retry_preflight", str(body.target)
        )
        if not service(request).public(original)["can_retry"]:
            raise InputError(
                "Temporary input is unavailable or this job is not retryable. Ask the owner to resubmit.",
                code="job_not_retryable",
                status=409,
            )
    return await service(request).repo.admin(
        user.user_id, action, str(body.target), body.model_dump(mode="json")
    )


@router.post("/api/v1/admin/cache/invalidate")
async def invalidate(
    request: Request, user: Annotated[Identity, Depends(require_admin)]
):
    from ..operations.invalidation import set_generation

    changed = await service(request).repo.admin(user.user_id, "cache_invalidate")
    set_generation(request.app, changed["cache_generation"])
    cleaned = await request.app.state.public_cache.invalidate()
    return {
        "ok": True,
        "cache_generation": changed["cache_generation"],
        "redis_physical_cleanup": cleaned,
    }


@router.get("/metrics", include_in_schema=False)
async def metrics(request: Request):
    token = request.app.state.settings.metrics_token.get_secret_value()
    supplied = request.headers.get("authorization", "").removeprefix("Bearer ")
    if not token or not secrets.compare_digest(token, supplied):
        raise InputError("Metrics authorization required.", status=401)
    if request.app.state.jobs is not None:
        stats = await service(request).repo.command("statistics")
        for state in (
            "queued",
            "running",
            "retrying",
            "completed",
            "completed_partial",
            "failed",
            "cancellation_requested",
            "cancelled",
            "expired",
        ):
            QUEUE.labels(state).set(stats["jobs"].get(state, 0))
        WORKERS.set(stats["available_workers"])
    return Response(scrape(), media_type="text/plain; version=0.0.4; charset=utf-8")
