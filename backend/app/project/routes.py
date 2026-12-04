"""Authenticated advanced scans, original-report graph/SBOM access and comparisons."""

import json
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from fastapi.responses import Response
from pydantic import ValidationError
from starlette.concurrency import run_in_threadpool

from ..auth import Identity, require_user
from ..errors import InputError
from ..ml.routes import NamingInput, assess
from ..models import ScanName, ScanReport, Strategy
from ..operations.admission import scan_user
from .comparison import compare_reports
from .github import snapshot
from .safety import read_zip
from .sbom import generate
from .schema import CompareRequest, ProjectRequest, RepositoryRequest

router = APIRouter(tags=["Project intelligence"])


def pipeline(request):
    return request.app.state.project_scanner


@router.post("/api/v1/project/files", response_model=ScanReport)
async def scan_files(
    payload: ProjectRequest,
    request: Request,
    user: Annotated[Identity, Depends(scan_user)],
):
    kinds = {
        "source": "source_code",
        "files": "files",
        "manifest": "manifest",
        "lockfile": "lockfile",
    }
    return await pipeline(request).run(
        user,
        [f.model_dump() for f in payload.files],
        payload.model_dump(exclude={"files"}),
        kind=kinds[payload.mode],
    )


@router.post("/api/v1/project/uploads", response_model=ScanReport)
async def scan_uploads(
    request: Request,
    user: Annotated[Identity, Depends(scan_user)],
    files: Annotated[list[UploadFile], File()],
    strategy: Annotated[Strategy, Form()] = Strategy.hybrid,
    scan_name: Annotated[ScanName | None, Form()] = None,
    language: Annotated[
        Literal["auto", "javascript", "typescript", "python"], Form()
    ] = "auto",
):
    settings = request.app.state.scanner.settings
    content, archive_meta = await read_uploads(files, settings, language)
    try:
        payload = ProjectRequest(files=content, strategy=strategy, scan_name=scan_name)
    except ValidationError:
        raise InputError(
            "Upload contains an unsafe path, unsupported language or invalid project fields.",
            code="invalid_project_input",
            status=422,
        ) from None
    return await pipeline(request).run(
        user,
        [f.model_dump() for f in payload.files],
        payload.model_dump(exclude={"files"}),
        kind="project_zip" if archive_meta is not None else "files",
        archive=archive_meta,
    )


@router.post("/api/v1/project/github", response_model=ScanReport)
async def scan_repository(
    payload: RepositoryRequest,
    request: Request,
    user: Annotated[Identity, Depends(scan_user)],
):
    pipe = pipeline(request)
    async with pipe.admission():
        files, metadata = await snapshot(
            payload.url,
            payload.ref,
            request.app.state.scanner.settings,
            cache=request.app.state.public_cache,
        )
        return await pipe.run(
            user,
            files,
            payload.model_dump(),
            kind="github",
            repository=metadata,
            reserved=True,
        )


@router.get("/api/v1/scans/{scan_id}/graph")
async def graph(
    scan_id: UUID, request: Request, user: Annotated[Identity, Depends(require_user)]
):
    report = await request.app.state.private_scans.get(user, str(scan_id))
    return (report.project or {}).get(
        "graph",
        {
            "schema_version": 1,
            "nodes": [],
            "edges": [],
            "limitations": ["This older scan has no stored project graph."],
        },
    )


@router.get("/api/v1/scans/{scan_id}/sbom.json")
async def sbom(
    scan_id: UUID, request: Request, user: Annotated[Identity, Depends(require_user)]
):
    report = await request.app.state.private_scans.get(user, str(scan_id))
    document = await run_in_threadpool(generate, report)
    return Response(
        json.dumps(document),
        media_type="application/vnd.cyclonedx+json",
        headers={
            "Content-Disposition": f'attachment; filename="deptrust-{scan_id}.cdx.json"'
        },
    )


@router.post("/api/v1/scans/compare")
async def compare(
    payload: CompareRequest,
    request: Request,
    user: Annotated[Identity, Depends(require_user)],
):
    before = await request.app.state.private_scans.get(user, str(payload.before))
    after = await request.app.state.private_scans.get(user, str(payload.after))
    return compare_reports(before, after)


@router.post("/api/v1/scans/{scan_id}/packages/{result_index}/explain")
async def package_explain(
    scan_id: UUID,
    result_index: int,
    request: Request,
    user: Annotated[Identity, Depends(require_user)],
):
    report = await request.app.state.private_scans.get(user, str(scan_id))
    if not 0 <= result_index < len(report.results):
        raise InputError("Package was not found in this report.", status=404)
    item = report.results[result_index]
    if not item.ml or item.ml.get("model_version") != "synthetic-naming-v1":
        raise InputError(
            "No compatible stored active-model assessment is available.",
            code="explanation_unavailable",
        )
    result = await assess(
        NamingInput(
            ecosystem=item.dependency.ecosystem.value, name=item.dependency.name
        ),
        user,
        True,
    )
    return {
        "scan_id": str(scan_id),
        "result_index": result_index,
        "assessment": result,
        "original_report_changed": False,
        "note": "On-demand naming explanation for this stored identity. Registry/advisory timestamps retain their original values.",
    }


async def read_uploads(files, settings, language="auto"):
    if len(files) > settings.project_max_files:
        raise InputError("Too many uploaded files.", status=413)
    content = []
    archive_meta = None
    try:
        for upload in files:
            path = upload.filename or "source.txt"
            limit = (
                settings.project_zip_bytes
                if path.lower().endswith(".zip")
                else settings.project_file_bytes
            )
            raw = await upload.read(limit + 1)
            if len(raw) > limit:
                raise InputError(
                    "Upload exceeds configured size limit.",
                    code="upload_limit",
                    status=413,
                )
            if path.lower().endswith(".zip"):
                if len(files) != 1:
                    raise InputError(
                        "Upload a single project ZIP separately from individual files."
                    )
                content, archive_meta = await run_in_threadpool(read_zip, raw, settings)
            else:
                try:
                    content.append(
                        {
                            "path": path,
                            "content": raw.decode("utf-8-sig"),
                            "language": language,
                        }
                    )
                except UnicodeError:
                    raise InputError(
                        "Source/manifests must be UTF8 text.", code="invalid_encoding"
                    ) from None
    finally:
        for upload in files:
            await upload.close()
    try:
        checked = ProjectRequest(files=content)
    except ValidationError:
        raise InputError(
            "Upload contains an unsafe path or invalid fields.",
            code="invalid_project_input",
            status=422,
        ) from None
    return [f.model_dump() for f in checked.files], archive_meta
