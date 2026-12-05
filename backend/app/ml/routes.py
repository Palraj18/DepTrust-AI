"""Public aggregate model status; authenticated and rate-bounded naming assessments."""

import asyncio
import json
from collections import defaultdict, deque
from time import monotonic
from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, Field, field_validator
from starlette.concurrency import run_in_threadpool

from backend.app.auth import Identity
from backend.app.config import ROOT
from backend.app.errors import InputError
from backend.app.operations.admission import scan_user

from .features import normalize
from .lifecycle import get_active_model as get_model

router = APIRouter(prefix="/api/v1/ml", tags=["Experimental naming ML"])
capacity = asyncio.Semaphore(2)
starts = defaultdict(deque)


class NamingInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ecosystem: Literal["npm", "PyPI"]
    name: str = Field(min_length=1, max_length=214)

    @field_validator("name")
    @classmethod
    def bounded_identity(cls, value, info):
        return normalize(info.data.get("ecosystem"), value)


class NamingOutput(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)
    schema_version: Literal[1]
    available: bool
    state: Literal[
        "naming_indicator", "no_naming_indicator", "uncertain", "unavailable"
    ]
    error: str | None = None
    fallback_reason: str | None = None
    model_version: str | None = None
    algorithm: str | None = None
    target: str
    experimental: bool
    interpretation: str
    ecosystem: Literal["npm", "PyPI"] | None = None
    name: str | None = None
    synthetic_variant_probability: float | None = Field(None, ge=0, le=1)
    threshold: float | None = Field(None, ge=0, le=1)
    abstention_half_width: float | None = Field(None, ge=0, le=1)
    reason: str | None = None
    recommended_action: str | None = None
    limitations: list[str] = Field(default_factory=list)
    out_of_range_features: list[str] = Field(default_factory=list)
    shap: dict | None = None
    calibrated: bool = False
    calibration_scope: str | None = None
    cache_hit: bool = False
    processing_ms: float | None = Field(None, ge=0)


def aggregate(file):
    path = ROOT / "research/phase6" / file
    try:
        if path.stat().st_size > 4 * 1024 * 1024:
            return {"available": False}
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"available": False}


@router.get("/study")
async def advanced_study():
    return {
        file: advanced_aggregate(file + ".json")
        for file in [
            "evaluation",
            "dataset_audit",
            "ablation",
            "calibration",
            "learning_curve",
            "ensembles",
            "shap_global",
            "shap_local_example",
            "model_metadata",
            "promotion",
        ]
    }


@router.get("/phase9")
async def phase9_study():
    """Only a fixed, small public aggregate; no paths or private artifacts accepted."""
    path = ROOT / "research/phase9/summary.json"
    try:
        if path.stat().st_size > 131072:
            return {"available": False}
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"available": False}


def advanced_aggregate(file):
    path = ROOT / "research/phase6_1" / file
    try:
        if path.stat().st_size > 4 * 1024 * 1024:
            return {"available": False}
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {"available": False}


@router.get("/status")
async def status():
    return get_model().status()


@router.get("/info")
async def info():
    return {
        "status": get_model().status(),
        "metadata": get_model().metadata,
        "dataset": aggregate("dataset_audit.json"),
    }


@router.get("/evaluation")
async def evaluation():
    return aggregate("evaluation.json")


@router.get("/importance")
async def importance():
    return aggregate("shap_global.json")


async def assess(body, user, explanation, provider=get_model):
    now = monotonic()
    # Bounded account buckets; no token, email or package name is logged/stored here.
    if len(starts) > 1024:
        for key in list(starts):
            if not starts[key] or starts[key][-1] < now - 60:
                del starts[key]
        if len(starts) > 1024:
            raise InputError(
                "Naming assessment capacity reached.", code="ml_busy", status=429
            )
    queue = starts[user.user_id]
    while queue and queue[0] < now - 60:
        queue.popleft()
    if len(queue) >= 30 or capacity.locked():
        raise InputError(
            "Naming assessment is busy. Retry shortly.", code="ml_busy", status=429
        )
    queue.append(now)
    async with capacity:
        from backend.app.operations.metrics import observe_ml

        started = monotonic()
        try:
            result = await run_in_threadpool(
                lambda: provider().predict(body.ecosystem, body.name, explanation)
            )
        except Exception:
            observe_ml(
                "shap" if explanation else "inference",
                monotonic() - started,
                outcome="error",
            )
            raise
        observe_ml(
            "shap" if explanation else "inference", monotonic() - started, result
        )
        return result


@router.post("/predict", response_model=NamingOutput)
async def predict(body: NamingInput, user: Annotated[Identity, Depends(scan_user)]):
    return await assess(body, user, False)


@router.post("/explain", response_model=NamingOutput)
async def explain(body: NamingInput, user: Annotated[Identity, Depends(scan_user)]):
    return await assess(body, user, True)


async def enrich_scan(report):
    if report.strategy.value != "hybrid":
        return report
    if capacity.locked():
        for item in report.results:
            item.ml = {
                "schema_version": 1,
                "state": "unavailable",
                "reason": "Naming model capacity reached; evidence checks remain valid.",
            }
        return report
    async with capacity:
        started = monotonic()
        result = await run_in_threadpool(get_model().enrich, report)
        result.processing_duration_ms += (monotonic() - started) * 1000
        return result


@router.post("/candidate/explain", response_model=NamingOutput)
async def candidate_explain(
    body: NamingInput, user: Annotated[Identity, Depends(scan_user)]
):
    from .lifecycle import get_candidate_model

    return await assess(body, user, True, get_candidate_model)
