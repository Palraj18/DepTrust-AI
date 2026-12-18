import asyncio
import logging
from contextlib import asynccontextmanager
from typing import Annotated, Literal
from uuid import UUID

import httpx
from fastapi import Depends, FastAPI, File, Form, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from starlette.exceptions import HTTPException

from . import __version__
from .auth import Identity, TokenVerifier, require_user
from .config import Settings
from .database import HistoryRepository, SupabaseHistory
from .errors import InputError
from .jobs.repository import JobRepository
from .jobs.service import JobService
from .jobs.storage import InputStore
from .jobs.supabase_storage import SupabaseInputStore
from .middleware import LocalBoundary, RequestLimits, configure_logging, error_body
from .ml.routes import enrich_scan
from .ml.routes import router as ml_router
from .models import (
    ErrorResponse,
    ManifestScanRequest,
    ManualScanRequest,
    ProfileUpdate,
    ScanName,
    ScanReport,
    Strategy,
)
from .operations.admission import scan_user
from .operations.cache import PublicCache
from .operations.metrics import MetricsMiddleware
from .parsers import parse_manifest, parse_manual
from .private_scans import PrivateScans
from .project.pipeline import ProjectPipeline
from .project.routes import router as project_router
from .reports import export_csv
from .research import research_summary
from .service import Scanner
from .upstream import SafeHTTP


def create_app(
    settings: Settings | None = None,
    *,
    transport: httpx.AsyncBaseTransport | None = None,
    identity_transport: httpx.AsyncBaseTransport | None = None,
    history_repository: HistoryRepository | None = None,
    job_repository=None,
    job_input_store=None,
) -> FastAPI:
    settings = settings or Settings()
    configure_logging()

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        async with (
            httpx.AsyncClient(
                transport=transport,
                follow_redirects=False,
                trust_env=False,
                headers={
                    "User-Agent": "DepTrust-AI/0.2.0 metadata-research-scanner",
                    "Accept": "application/json",
                },
                limits=httpx.Limits(
                    max_connections=settings.max_concurrency,
                    max_keepalive_connections=settings.max_concurrency,
                ),
            ) as client,
            httpx.AsyncClient(
                transport=identity_transport,
                follow_redirects=False,
                trust_env=False,
                timeout=settings.supabase_timeout_seconds,
                limits=httpx.Limits(max_connections=16, max_keepalive_connections=8),
            ) as identity_client,
        ):
            from .ml.lifecycle import get_active_model as get_model

            await asyncio.to_thread(get_model)
            application.state.scanner = Scanner(SafeHTTP(client, settings), settings)
            application.state.token_verifier = TokenVerifier(identity_client, settings)
            application.state.history = history_repository or SupabaseHistory(
                identity_client, settings
            )
            application.state.private_scans = PrivateScans(
                application.state.history, settings
            )
            application.state.public_cache = PublicCache(
                settings.redis_cache_url.get_secret_value(),
                int(settings.cache_ttl_seconds),
            )
            application.state.scanner.osv.http.distributed_cache = (
                application.state.public_cache
            )
            application.state.access_repo = (
                (job_repository or JobRepository(identity_client, settings))
                if (
                    job_repository is not None
                    or (
                        history_repository is None
                        and settings.supabase_secret_key.get_secret_value()
                    )
                )
                else None
            )
            application.state.jobs = None
            application.state.job_inputs = None
            if settings.jobs_enabled:
                application.state.job_inputs = (
                    job_input_store
                    or (
                        SupabaseInputStore(settings)
                        if settings.job_input_backend == "supabase_storage"
                        else InputStore(settings.job_input_dir)
                    )
                )
                if isinstance(application.state.job_inputs, SupabaseInputStore):
                    await asyncio.to_thread(application.state.job_inputs.validate)
                application.state.jobs = JobService(
                    job_repository or JobRepository(identity_client, settings),
                    application.state.job_inputs,
                    settings,
                )
                application.state.jobs.cache = application.state.public_cache
            application.state.project_scanner = ProjectPipeline(
                application.state.scanner, application.state.private_scans, settings
            )
            maintenance = None
            inline_worker = None
            if settings.jobs_enabled and settings.job_backend == "celery":

                async def maintain():
                    while True:
                        try:
                            await application.state.jobs.cleanup()
                            await application.state.jobs.relay()
                        except Exception:  # noqa: BLE001 - no credential-bearing connection errors logged
                            logging.getLogger("deptrust").warning(
                                "job_delivery_temporarily_unavailable"
                            )
                        await asyncio.sleep(10)

                maintenance = asyncio.create_task(maintain())
            elif settings.jobs_enabled and settings.inline_job_worker:
                from .jobs.inline import serve

                inline_worker = asyncio.create_task(serve(application))
            try:
                yield
            finally:
                for task in (maintenance, inline_worker):
                    if task:
                        task.cancel()
                await asyncio.gather(
                    *(task for task in (maintenance, inline_worker) if task),
                    return_exceptions=True,
                )
                if application.state.job_inputs is not None:
                    close = getattr(application.state.job_inputs, "close", None)
                    if close:
                        close()
                await application.state.public_cache.close()

    app = FastAPI(
        title="DepTrust AI Core Scanner",
        version=__version__,
        lifespan=lifespan,
        description=(
            "Authenticated metadata scanner. No installation or execution of scanned dependencies. "
            "Findings are evidence-based; a heuristic index is not an ML model or safety guarantee. "
            "Supabase Auth and owner-isolated immutable scan history. Account setup is required."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        responses={
            status: {"model": ErrorResponse}
            for status in [400, 401, 403, 404, 408, 413, 415, 422, 429, 500, 503]
        },
    )
    app.state.settings = settings
    app.include_router(ml_router)
    app.include_router(project_router)
    from .jobs.routes import router as jobs_router

    app.include_router(jobs_router)
    app.add_middleware(LocalBoundary, settings=settings)
    app.add_middleware(RequestLimits, settings=settings)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE"],
        allow_headers=[
            "Content-Type",
            "Authorization",
            "Idempotency-Key",
            "Last-Event-ID",
        ],
        expose_headers=["X-Request-ID", "Retry-After"],
    )

    app.add_middleware(MetricsMiddleware)

    @app.exception_handler(InputError)
    async def handle_input(_request: Request, exc: InputError):
        headers = (
            {"Retry-After": "60"}
            if exc.status == 429
            else {"WWW-Authenticate": "Bearer"}
            if exc.status == 401
            else None
        )
        return JSONResponse(
            error_body(exc.code, exc.message), status_code=exc.status, headers=headers
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation(_request: Request, exc: RequestValidationError):
        # Never echo arbitrary request values, URLs, or credentials in error bodies.
        body = error_body("validation_error", "Request schema validation failed.")
        body["error"]["fields"] = [
            {"location": list(e["loc"]), "type": e["type"]} for e in exc.errors()
        ]
        return JSONResponse(body, status_code=422)

    @app.exception_handler(Exception)
    async def handle_unexpected(_request: Request, exc: Exception):
        logging.getLogger("deptrust").error(
            "request_failed", extra={"error_type": type(exc).__name__}
        )
        return JSONResponse(
            error_body("internal_error", "The request could not be completed."),
            status_code=500,
            headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"},
        )

    @app.exception_handler(HTTPException)
    async def handle_http(_request: Request, exc: HTTPException):
        return JSONResponse(
            error_body(
                "http_error", "The requested route or operation is unavailable."
            ),
            status_code=exc.status_code,
        )

    @app.get("/health", tags=["Health"], include_in_schema=False)
    @app.get("/api/v1/health", tags=["Health"])
    async def health() -> dict[str, str]:
        return {
            "status": "ok",
            "version": __version__,
            "mode": "authenticated",
            "authentication": "supabase",
            "storage": "configured"
            if settings.supabase_secret_key.get_secret_value()
            else "configuration_required",
            "checks": "process health only; does not assert upstream availability",
        }

    async def complete_scan(
        request,
        user,
        dependencies,
        source_type,
        source_text,
        strategy,
        ai_generated_origin,
        scan_name=None,
    ):
        report = await request.app.state.scanner.scan(
            dependencies,
            source_type=source_type,
            source_text=source_text,
            strategy=strategy,
            ai_generated_origin=ai_generated_origin,
        )
        report.scan_name = scan_name
        report = await enrich_scan(report)
        return await request.app.state.private_scans.save(user, report)

    @app.post("/api/v1/scans/packages", response_model=ScanReport, tags=["Scans"])
    async def scan_packages(
        payload: ManualScanRequest,
        request: Request,
        user: Annotated[Identity, Depends(scan_user)],
    ):
        dependencies = parse_manual(payload.packages, settings)
        return await complete_scan(
            request,
            user,
            dependencies,
            source_type="manual",
            source_text=payload.model_dump_json(),
            strategy=payload.strategy,
            ai_generated_origin=payload.ai_generated_origin,
            scan_name=payload.scan_name,
        )

    @app.post("/api/v1/scans/manifests", response_model=ScanReport, tags=["Scans"])
    async def scan_manifest(
        payload: ManifestScanRequest,
        request: Request,
        user: Annotated[Identity, Depends(scan_user)],
    ):
        dependencies = parse_manifest(payload.manifest_type, payload.content, settings)
        return await complete_scan(
            request,
            user,
            dependencies,
            source_type=payload.manifest_type,
            source_text=payload.content,
            strategy=payload.strategy,
            ai_generated_origin=payload.ai_generated_origin,
            scan_name=payload.scan_name,
        )

    @app.post("/api/v1/scans/uploads", response_model=ScanReport, tags=["Scans"])
    async def scan_upload(
        request: Request,
        user: Annotated[Identity, Depends(scan_user)],
        file: Annotated[UploadFile, File()],
        manifest_type: Annotated[Literal["package.json", "requirements.txt"], Form()],
        strategy: Annotated[Strategy, Form()] = Strategy.hybrid,
        ai_generated_origin: Annotated[bool, Form()] = False,
        scan_name: Annotated[ScanName | None, Form()] = None,
    ):
        try:
            raw = await file.read(settings.max_manifest_bytes + 1)
        finally:
            await file.close()
        if len(raw) > settings.max_manifest_bytes:
            raise InputError(
                "Manifest exceeds the configured byte limit.",
                code="manifest_too_large",
                status=413,
            )
        try:
            content = raw.decode("utf-8-sig")
        except UnicodeDecodeError:
            raise InputError(
                "Manifest must be UTF-8 text.", code="invalid_encoding"
            ) from None
        dependencies = parse_manifest(manifest_type, content, settings)
        return await complete_scan(
            request,
            user,
            dependencies,
            source_type=manifest_type,
            source_text=content,
            strategy=strategy,
            ai_generated_origin=ai_generated_origin,
            scan_name=scan_name,
        )

    @app.get("/api/v1/scans", tags=["History"])
    async def history(
        request: Request,
        user: Annotated[Identity, Depends(require_user)],
        limit: int = Query(20, ge=1, le=100),
        offset: int = Query(0, ge=0, le=100000),
        q: str = Query("", max_length=128),
        source: Literal[
            "",
            "manual",
            "package.json",
            "requirements.txt",
            "source_code",
            "files",
            "project_zip",
            "github",
            "manifest",
            "lockfile",
        ] = "",
        category: Literal["", "vulnerable", "malicious", "missing", "partial"] = "",
    ):
        return await request.app.state.history.list(
            user, limit=limit, offset=offset, query=q, source=source, category=category
        )

    @app.get("/api/v1/research", tags=["Research"])
    async def public_research():
        return research_summary()

    @app.get("/api/v1/dashboard", tags=["Account"])
    async def dashboard(
        request: Request, user: Annotated[Identity, Depends(require_user)]
    ):
        return await request.app.state.history.dashboard(user)

    @app.get("/api/v1/account/profile", tags=["Account"])
    async def profile(
        request: Request, user: Annotated[Identity, Depends(require_user)]
    ):
        return await request.app.state.history.profile(user)

    @app.patch("/api/v1/account/profile", tags=["Account"])
    async def update_profile(
        payload: ProfileUpdate,
        request: Request,
        user: Annotated[Identity, Depends(require_user)],
    ):
        return await request.app.state.history.profile(user, payload)

    @app.get("/api/v1/scans/{scan_id}", response_model=ScanReport, tags=["Reports"])
    async def get_report(
        scan_id: UUID,
        request: Request,
        user: Annotated[Identity, Depends(require_user)],
    ):
        return await request.app.state.private_scans.get(user, str(scan_id))

    @app.delete("/api/v1/scans/{scan_id}", tags=["History"])
    async def delete_report(
        scan_id: UUID,
        request: Request,
        user: Annotated[Identity, Depends(require_user)],
    ):
        if not await request.app.state.history.delete(user, str(scan_id)):
            raise InputError(
                "Report was not found in your account.",
                code="report_not_found",
                status=404,
            )
        request.app.state.private_scans.unsaved._remove(
            user.user_id + ":" + str(scan_id)
        )
        return {"deleted": True, "scan_id": str(scan_id)}

    @app.post(
        "/api/v1/scans/{scan_id}/save", response_model=ScanReport, tags=["History"]
    )
    async def retry_save(
        scan_id: UUID,
        request: Request,
        user: Annotated[Identity, Depends(require_user)],
    ):
        # Accepts no report body: only previously server-generated owner-scoped data.
        report = await request.app.state.private_scans.get(user, str(scan_id))
        return await request.app.state.private_scans.save(user, report)

    @app.get(
        "/api/v1/scans/{scan_id}/report.json",
        tags=["Reports"],
        responses={200: {"content": {"application/json": {}}}},
    )
    async def json_report(
        scan_id: UUID,
        request: Request,
        user: Annotated[Identity, Depends(require_user)],
    ):
        report = await request.app.state.private_scans.get(user, str(scan_id))
        return Response(
            report.model_dump_json(),
            media_type="application/json",
            headers={
                "Content-Disposition": f'attachment; filename="deptrust-{scan_id}.json"'
            },
        )

    @app.get(
        "/api/v1/scans/{scan_id}/report.csv",
        tags=["Reports"],
        responses={200: {"content": {"text/csv": {}}}},
    )
    async def csv_report(
        scan_id: UUID,
        request: Request,
        user: Annotated[Identity, Depends(require_user)],
    ):
        return Response(
            export_csv(await request.app.state.private_scans.get(user, str(scan_id))),
            media_type="text/csv",
            headers={
                "Content-Disposition": f'attachment; filename="deptrust-{scan_id}.csv"'
            },
        )

    return app


app = create_app()
