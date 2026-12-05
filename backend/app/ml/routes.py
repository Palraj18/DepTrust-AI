"""Public aggregate model status; authenticated and rate-bounded naming assessments."""

import asyncio
import json
import math
from collections import defaultdict, deque
from time import monotonic
from typing import Annotated, Any, Literal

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


def phase9_1_artifact(filename: str) -> dict[str, Any] | list[Any] | None:
    allowed = {
        "results.json",
        "npm_results.json",
        "shap.json",
        "holdout_gate.json",
        "acquisition.json",
        "frozen_selection.json",
    }
    if filename not in allowed:
        return None
    path = ROOT / "research/phase9_1" / filename
    try:
        if path.stat().st_size > 2 * 1024 * 1024:
            return None
        data = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(data, (dict, list)):
            return data
        return None
    except (OSError, ValueError):
        return None


def finite_number(value: object) -> bool:
    return (
        isinstance(value, (int, float))
        and not isinstance(value, bool)
        and math.isfinite(value)
    )


@router.get("/phase9-1")
async def phase9_1_study():
    """Expose fixed research aggregates only; never load research model binaries."""
    results = phase9_1_artifact("results.json")
    npm = phase9_1_artifact("npm_results.json")
    shap = phase9_1_artifact("shap.json")
    gate = phase9_1_artifact("holdout_gate.json")
    acquisition = phase9_1_artifact("acquisition.json")
    selection = phase9_1_artifact("frozen_selection.json")
    if not isinstance(results, dict):
        return {"schema_version": 1, "available": False}
    if not isinstance(npm, dict):
        return {"schema_version": 1, "available": False}
    if not isinstance(shap, dict):
        return {"schema_version": 1, "available": False}
    if not isinstance(gate, dict):
        return {"schema_version": 1, "available": False}
    if not isinstance(selection, dict):
        return {"schema_version": 1, "available": False}
    if not isinstance(acquisition, list) or not all(
        isinstance(item, dict)
        and all(key in item for key in ("path", "bytes", "sha256", "license"))
        for item in acquisition
    ):
        return {"schema_version": 1, "available": False}
    if not all(
        key in results
        for key in (
            "target",
            "baseline_phase9_naming_LR",
            "candidates",
            "selected",
            "limitations",
        )
    ) or not all(
        isinstance(results.get(key), dict)
        for key in ("baseline_phase9_naming_LR",)
    ):
        return {"schema_version": 1, "available": False}
    if not isinstance(results.get("candidates"), list) or not all(
        isinstance(row, dict)
        and isinstance(row.get("model"), str)
        and isinstance(row.get("metrics"), dict)
        for row in results["candidates"]
    ):
        return {"schema_version": 1, "available": False}
    if not isinstance(results.get("selected"), str):
        return {"schema_version": 1, "available": False}
    if not isinstance(results.get("limitations"), list) or not all(
        isinstance(item, str) for item in results["limitations"]
    ):
        return {"schema_version": 1, "available": False}
    if not all(
        key in npm
        for key in (
            "raw_holdout_rows",
            "clean_rows",
            "eligible_holdout_rows",
            "baseline_phase9_naming_LR",
            "separate_npm_LR",
            "training_rows",
            "limitations",
        )
    ) or not all(
        isinstance(npm.get(key), dict)
        for key in ("baseline_phase9_naming_LR", "separate_npm_LR")
    ):
        return {"schema_version": 1, "available": False}
    if not isinstance(npm.get("limitations"), list) or not all(
        isinstance(item, str) for item in npm["limitations"]
    ):
        return {"schema_version": 1, "available": False}
    if not all(
        key in gate
        for key in (
            "raw_training_rows",
            "training_groups",
            "raw_holdout_rows",
            "eligible_holdout_rows",
            "removed_train_template_family_or_prior_phase9_overlap",
            "eligible_groups_by_label",
        )
    ):
        return {"schema_version": 1, "available": False}
    if not isinstance(selection.get("cv"), list) or not all(
        isinstance(row, dict)
        and isinstance(row.get("model"), str)
        and finite_number(row.get("mean_BA"))
        for row in selection["cv"]
    ):
        return {"schema_version": 1, "available": False}

    feature_names = shap.get("feature_names")
    mean_abs = shap.get("mean_abs")
    local = shap.get("local")
    local_values = local.get("contributions") if isinstance(local, dict) else None
    if not (
        isinstance(feature_names, list)
        and all(isinstance(feature, str) for feature in feature_names)
        and isinstance(shap.get("features"), int)
        and len(feature_names) == shap["features"]
        and isinstance(mean_abs, list)
        and len(mean_abs) == len(feature_names)
        and all(finite_number(value) for value in mean_abs)
        and isinstance(local, dict)
        and finite_number(local.get("base"))
        and finite_number(local.get("output"))
        and isinstance(local_values, list)
        and len(local_values) == len(feature_names)
        and all(finite_number(value) for value in local_values)
        and finite_number(shap.get("max_additivity_residual"))
        and finite_number(shap.get("repeat_contribution_delta"))
        and isinstance(shap.get("method"), str)
        and isinstance(shap.get("limitations"), str)
        and isinstance(shap.get("rows"), int)
    ):
        return {"schema_version": 1, "available": False}

    active = get_model().status()
    cv_scores = {row["model"]: row["mean_BA"] for row in selection["cv"]}
    candidates = [
        {
            **row,
            "grouped_cv_balanced_accuracy": cv_scores.get(row["model"]),
        }
        for row in results["candidates"]
    ]
    selected = next(
        (row for row in candidates if row["model"] == results.get("selected")),
        None,
    )
    if selected is None or not isinstance(npm["limitations"], list):
        return {"schema_version": 1, "available": False}
    return {
        "schema_version": 1,
        "available": True,
        "status": "research_preview_only",
        "target": results["target"],
        "active_model": {
            "model_version": active.get("model_version"),
            "algorithm": active.get("algorithm"),
            "experimental": active.get("experimental", True),
        },
        "dataset": {
            "source": "PyPIguard-Research",
            "source_url": "https://github.com/rahat239/PyPIguard-Research",
            "revision": "af4deace6fac97ab6397d620a3e09e926a76c15a",
            "license": "Repository MIT; no separate processed-CSV license was found.",
            "training_rows": gate["raw_training_rows"],
            "training_groups": gate["training_groups"],
            "pypi_holdout": {
                "raw_rows": gate["raw_holdout_rows"],
                "eligible_rows": gate["eligible_holdout_rows"],
                "excluded_rows": gate["removed_train_template_family_or_prior_phase9_overlap"],
                "groups_by_label": gate["eligible_groups_by_label"],
            },
            "npm_holdout": {
                "raw_rows": npm["raw_holdout_rows"],
                "clean_rows": npm["clean_rows"],
                "eligible_rows": npm["eligible_holdout_rows"],
            },
            "acquired_files": acquisition,
        },
        "pypi": {
            "baseline": results["baseline_phase9_naming_LR"],
            "candidates": candidates,
            "selected": selected,
            "eligible_rows": gate["eligible_holdout_rows"],
        },
        "npm": {
            "baseline": npm["baseline_phase9_naming_LR"],
            "separate_model": npm["separate_npm_LR"],
            "eligible_rows": npm["eligible_holdout_rows"],
            "training_rows": npm["training_rows"],
        },
        "shap": {
            "method": shap["method"],
            "rows": shap["rows"],
            "features": shap["features"],
            "max_additivity_residual": shap["max_additivity_residual"],
            "repeat_contribution_delta": shap["repeat_contribution_delta"],
            "importance": [
                {"feature": feature, "mean_abs": value}
                for feature, value in zip(feature_names, mean_abs)
            ],
            "local": {
                "base_value": shap["local"]["base"],
                "model_output": shap["local"]["output"],
                "scale": "reported-malicious source-label probability",
                "contributions": [
                    {"feature": feature, "value": None, "contribution": value}
                    for feature, value in zip(feature_names, local_values)
                ],
            },
            "limitations": shap["limitations"],
        },
        "limitations": list(
            dict.fromkeys(results["limitations"] + npm["limitations"])
        ),
    }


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
