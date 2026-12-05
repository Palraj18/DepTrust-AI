"""Actual frozen-model reproduction, SHAP checks and bounded current-registry study."""

import argparse
import asyncio
import hashlib
import json
from collections import Counter
from datetime import UTC, datetime
from time import perf_counter
from urllib.parse import quote

import httpx
import numpy as np
from threadpoolctl import threadpool_limits

from backend.app.config import ROOT
from backend.app.ml.explain import explain_matrix
from backend.app.ml.features import FEATURES, extract, normalize
from backend.app.ml.runtime import NamingModel

from .prepare import OUT, write


def matrix(rows):
    return np.asarray(
        [
            [extract(row["ecosystem"], row["name"])[name] for name in FEATURES]
            for row in rows
        ]
    )


def benchmark(model):
    old = ROOT / "research/phase6_1"
    prior = json.loads((old / "evaluation.json").read_text())
    ledger = json.loads((old / "test_predictions.json").read_text())
    probability = model.model.predict_proba(matrix(ledger))[:, 1]
    delta = float(
        np.max(np.abs(probability - [row["phase6_probability"] for row in ledger]))
    )
    if delta > 1e-10:
        raise AssertionError("Frozen RF prediction reproduction failed")
    write(
        "model_comparison.json",
        {
            "target": prior["target"],
            "scope": "Reused Phase 6.1 family-disjoint benchmark; not a new untouched test set",
            "new_training_runs": 0,
            "rows": len(ledger),
            "frozen_RF_max_probability_delta": delta,
            "active_RF": prior["phase6_same_holdout"],
            "calibrated_candidate": prior["selected_test"],
            "candidate_unseen_transformations": prior["heldout_transformations"],
            "raw_models": prior["comparison"],
            "promotion": "No promotion: external dataset cannot validate the target; existing unseen-transformation gate failed",
            "source_sha256": {
                name: hashlib.sha256((old / name).read_bytes()).hexdigest()
                for name in [
                    "evaluation.json",
                    "test_predictions.json",
                    "ablation.json",
                    "calibration.json",
                    "runtime_latency.json",
                ]
            },
        },
    )
    # Use fixed hash sampling, never score/error/label selection.
    sample = sorted(
        ledger,
        key=lambda row: hashlib.sha256(
            (row["ecosystem"] + row["name"]).encode()
        ).hexdigest(),
    )[:64]
    X = matrix(sample)
    started = perf_counter()
    values, base = explain_matrix(model.explainer, X, "Random Forest")
    elapsed = (perf_counter() - started) * 1000
    output = model.model.predict_proba(X)[:, 1]
    residual = np.abs(base + values.sum(axis=1) - output)
    if not np.isfinite(values).all() or residual.max() >= 1e-5:
        raise AssertionError("SHAP additivity failure")
    repeated, repeated_base = explain_matrix(model.explainer, X[:2], "Random Forest")
    repeat_delta = float(np.max(np.abs(repeated - values[:2])))
    if repeat_delta > 1e-10 or not np.allclose(repeated_base, base[:2]):
        raise AssertionError("SHAP repeated-call inconsistency")
    write(
        "shap_checks.json",
        {
            "model": "synthetic-naming-v1",
            "method": "TreeExplainer interventional probability output; frozen training background",
            "sample": "64 SHA-priority rows from the reused 1299-row benchmark, no selection by score or outcome",
            "rows": len(sample),
            "features": len(FEATURES),
            "elapsed_ms": elapsed,
            "max_additivity_residual": float(residual.max()),
            "repeat_max_delta": repeat_delta,
            "importance": [
                {"feature": feature, "mean_abs_shap": float(value)}
                for feature, value in sorted(
                    zip(FEATURES, np.abs(values).mean(axis=0), strict=True),
                    key=lambda pair: -pair[1],
                )
            ],
            "examples": [
                {
                    "ecosystem": row["ecosystem"],
                    "name": row["name"],
                    "base": float(base[i]),
                    "model_output": float(output[i]),
                    "values": values[i].tolist(),
                    "feature_values": X[i].tolist(),
                }
                for i, row in enumerate(sample[:3])
            ],
            "interpretation": "Attributions explain the fitted synthetic naming model, not intent, actual hallucination or package safety",
        },
    )
    figures(prior, values, X)
    return prior


def figures(prior, shap_values, feature_values):
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from sklearn.metrics import ConfusionMatrixDisplay

    folder = OUT / "figures"
    folder.mkdir(exist_ok=True)
    models = prior["comparison"]
    fig, ax = plt.subplots(figsize=(9, 5))
    ax.barh(
        [row["algorithm"] for row in models],
        [row["test"]["balanced_accuracy"] for row in models],
    )
    ax.axvline(
        prior["phase6_same_holdout"]["balanced_accuracy"],
        label="Stable RF on identical rows",
        color="orange",
    )
    ax.set(
        xlim=(0, 1),
        xlabel="Balanced accuracy",
        title="Reused synthetic-origin benchmark: raw models at 0.5",
    )
    ax.legend()
    fig.tight_layout()
    fig.savefig(folder / "model-comparison.png", dpi=140)
    plt.close(fig)
    fig, axes = plt.subplots(1, 2, figsize=(9, 4))
    for ax, name, item in zip(
        axes,
        ["Stable RF", "Calibrated SVM (not promoted)"],
        [prior["phase6_same_holdout"], prior["selected_test"]],
        strict=True,
    ):
        ConfusionMatrixDisplay(
            np.asarray(item["confusion_matrix"]),
            display_labels=["Original", "Generated"],
        ).plot(ax=ax, colorbar=False)
        ax.set_title(name)
    fig.tight_layout()
    fig.savefig(folder / "confusion-matrices.png", dpi=140)
    plt.close(fig)
    fig, axes = plt.subplots(1, 3, figsize=(13, 4))
    for name, item in [
        ("Stable RF", prior["phase6_same_holdout"]),
        ("Calibrated SVM", prior["selected_test"]),
    ]:
        roc, pr, cal = (
            item["roc_curve"],
            item["precision_recall_curve"],
            item["calibration_curve"],
        )
        axes[0].plot(roc["fpr"], roc["tpr"], label=name)
        axes[1].plot(pr["recall"], pr["precision"], label=name)
        axes[2].plot(
            [r["mean_probability"] for r in cal],
            [r["observed_fraction"] for r in cal],
            marker="o",
            label=name,
        )
    for ax, title, xlabel, ylabel in zip(
        axes,
        ["ROC", "Precision-recall", "Calibration"],
        ["False-positive rate", "Recall", "Mean score"],
        ["Recall", "Precision", "Observed generated fraction"],
        strict=True,
    ):
        ax.set(title=title, xlabel=xlabel, ylabel=ylabel)
        ax.legend(fontsize=7)
    fig.suptitle("Reused family-disjoint naming benchmark; no malware ground truth")
    fig.tight_layout()
    fig.savefig(folder / "evaluation-curves.png", dpi=140)
    plt.close(fig)
    importance = np.abs(shap_values).mean(axis=0)
    order = np.argsort(importance)[-12:]
    fig, ax = plt.subplots(figsize=(9, 5))
    ax.barh([FEATURES[i] for i in order], importance[order])
    ax.set(
        xlabel="Mean absolute probability contribution",
        title="Actual RF SHAP: 64 sampled benchmark rows",
    )
    fig.tight_layout()
    fig.savefig(folder / "shap-global.png", dpi=140)
    plt.close(fig)
    fig, ax = plt.subplots(figsize=(9, 5))
    rng = np.random.default_rng(9)
    for index, feature in enumerate(order):
        v = feature_values[:, feature]
        colors = (v - v.min()) / max(float(np.ptp(v)), 1e-9)
        ax.scatter(
            shap_values[:, feature],
            index + rng.normal(0, 0.09, len(v)),
            c=colors,
            cmap="coolwarm",
            s=13,
            vmin=0,
            vmax=1,
        )
    ax.set_yticks(range(len(order)), [FEATURES[i] for i in order])
    ax.set(
        xlabel="Signed SHAP probability contribution",
        title="Actual SHAP summary: blue low / red high feature values",
    )
    fig.tight_layout()
    fig.savefig(folder / "shap-summary.png", dpi=140)
    plt.close(fig)
    first = json.loads((OUT / "shap_checks.json").read_text())["examples"][0]
    values = np.asarray(first["values"])
    order = np.argsort(-np.abs(values))
    starts = first["base"] + np.r_[0, np.cumsum(values[order])[:-1]]
    fig, ax = plt.subplots(figsize=(9, 6))
    ax.barh(
        range(len(order)),
        values[order],
        left=starts,
        color=["#be123c" if v >= 0 else "#0f766e" for v in values[order]],
    )
    ax.set_yticks(range(len(order)), [FEATURES[i] for i in order])
    ax.axvline(first["base"], color="gray", linestyle="--", label="Base")
    ax.axvline(first["model_output"], color="black", label="Final model output")
    ax.legend()
    ax.set(
        xlabel="Synthetic naming probability units",
        title="Actual local SHAP waterfall; model behavior, not malicious intent",
    )
    fig.tight_layout()
    fig.savefig(folder / "shap-local-waterfall.png", dpi=140)
    plt.close(fig)


async def registry_study(model):
    rows = json.loads((OUT / "external/observations.json").read_text())
    semaphore = asyncio.Semaphore(2)
    async with httpx.AsyncClient(
        timeout=8, trust_env=False, follow_redirects=False
    ) as client:

        async def observe(row):
            ecosystem, name = row["ecosystem"], row["name"]
            url = (
                f"https://pypi.org/pypi/{quote(name, safe='')}/json"
                if ecosystem == "PyPI"
                else f"https://registry.npmjs.org/{quote(name, safe='')}"
            )
            result = {
                "ecosystem": ecosystem,
                "name": name,
                "url": url,
                "observed_at": datetime.now(UTC).isoformat(),
                "state": "unavailable",
            }
            started = perf_counter()
            async with semaphore:
                try:
                    async with client.stream("GET", url) as response:
                        result["http_status"] = response.status_code
                        if response.status_code == 404:
                            result["state"] = "missing_response"
                        elif response.status_code == 200:
                            body = bytearray()
                            async for chunk in response.aiter_bytes():
                                body.extend(chunk)
                                if len(body) > 2_000_000:
                                    raise ValueError("Metadata cap")
                            data = json.loads(body)
                            identity = (
                                data.get("info", {}).get("name")
                                if ecosystem == "PyPI"
                                else data.get("name")
                            )
                            if normalize(ecosystem, identity) == name:
                                result.update(
                                    state="registered",
                                    body_sha256=hashlib.sha256(body).hexdigest(),
                                )
                except (httpx.HTTPError, ValueError, TypeError):
                    result["error"] = (
                        "Registry request unavailable or invalid bounded metadata"
                    )
            result["duration_ms"] = (perf_counter() - started) * 1000
            return result

        controls = await asyncio.gather(
            *[
                observe({"ecosystem": "PyPI", "name": "pip"}),
                observe({"ecosystem": "npm", "name": "is-number"}),
            ]
        )
        control_ok = {
            row["ecosystem"]: row["state"] == "registered" for row in controls
        }
        observations = await asyncio.gather(*[observe(row) for row in rows])
    evaluated = []
    for row, observed in zip(rows, observations, strict=True):
        if observed["state"] == "missing_response":
            observed["state"] = (
                "currently_missing" if control_ok[row["ecosystem"]] else "unavailable"
            )
        start = perf_counter()
        fresh = model.predict(row["ecosystem"], row["name"], explain=True)
        first_ms = (perf_counter() - start) * 1000
        start = perf_counter()
        cached = model.predict(row["ecosystem"], row["name"], explain=True)
        cached_ms = (perf_counter() - start) * 1000
        assert fresh["available"] and not fresh["cache_hit"] and cached["cache_hit"]
        assert fresh["shap"]["additivity_error"] < 1e-5
        evaluated.append(
            {
                **row,
                "registry": observed,
                "naming_state": fresh["state"],
                "synthetic_score": fresh["synthetic_variant_probability"],
                "fresh_shap_call_ms": first_ms,
                "cached_shap_call_ms": cached_ms,
                "shap_residual": fresh["shap"]["additivity_error"],
            }
        )
    write("external/current_registry_and_scores.json", evaluated)
    counts = dict(Counter(row["registry"]["state"] for row in evaluated))
    write(
        "hybrid_comparison.json",
        {
            "cohort": "19 source-asserted observed npm/PyPI names; no independent historical truth or negative class",
            "rows": len(rows),
            "controls": controls,
            "current_registry_states": counts,
            "strategies": [
                {
                    "name": "A Registry",
                    "output": "Timestamped current presence/missing/unavailable",
                    "coverage": sum(
                        row["registry"]["state"] != "unavailable" for row in evaluated
                    ),
                },
                {
                    "name": "B ML only",
                    "output": "Synthetic naming state; cannot decide historical hallucination",
                    "coverage": len(evaluated),
                },
                {
                    "name": "C Hybrid",
                    "output": "Separate registry facts and naming indicators; no combined security probability",
                    "coverage": len(evaluated),
                },
                {
                    "name": "D Hybrid + SHAP + uncertainty",
                    "output": "Same facts plus genuine feature contributions and abstention",
                    "coverage": len(evaluated),
                    "uncertain_rows": sum(
                        row["naming_state"] == "uncertain" for row in evaluated
                    ),
                },
            ],
            "accuracy_precision_FPR_ROC_AUC": None,
            "reason": "Incompatible targets and unadjudicated positive-only source claims; no valid comparative classification ground truth",
            "historical_registered_now": sum(
                row["registry"]["state"] == "registered" for row in evaluated
            ),
            "interpretation": "Current disagreement can reflect drift or source misclassification; this study cannot attribute a registration to an attacker",
            "latency": {
                "fresh_shap_median_ms": float(
                    np.median([row["fresh_shap_call_ms"] for row in evaluated])
                ),
                "cached_shap_median_ms": float(
                    np.median([row["cached_shap_call_ms"] for row in evaluated])
                ),
            },
        },
    )


def main(live=False):
    model = NamingModel()
    assert model.available, model.error
    with threadpool_limits(limits=1):
        benchmark(model)
        if live:
            asyncio.run(registry_study(model))
    print(
        "Frozen benchmark reproduction and actual SHAP complete; no model trained or promoted"
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--live-registry", action="store_true")
    main(parser.parse_args().live_registry)
