"""Audit actual full-function SHAP, generate figures and a fail-closed promotion decision."""

import hashlib
import json
from time import perf_counter

import joblib
import numpy as np
from sklearn.base import clone
from threadpoolctl import threadpool_limits

from backend.app.ml.advanced_explain import AdvancedExplainer
from backend.app.ml.explain import shap

from .prepare import OUT, RAW, write
from .train import MODEL


def run():
    # Only locally generated artifacts are used by this offline training tool.
    final = joblib.load(MODEL / "model.joblib")
    meta = json.loads((MODEL / "metadata.json").read_text())
    data = json.loads((RAW / "dataset.json").read_text())
    rows = [r for r in data["rows"] if r["split"] == "test"][:64]
    background = json.loads((MODEL / "background.json").read_text())
    ex = AdvancedExplainer(final, background, meta["algorithm"])
    started = perf_counter()
    values, bases, outputs, errors, matrix = ex.explain(rows)
    ms = (perf_counter() - started) * 1000 / len(rows)
    importance = sorted(
        [
            {"feature": str(f), "mean_abs_shap": float(np.abs(values[:, i]).mean())}
            for i, f in enumerate(ex.names)
        ],
        key=lambda r: -r["mean_abs_shap"],
    )
    write(
        OUT / "shap_global.json",
        {
            "model_version": meta["model_version"],
            "scale": ex.scale,
            "rows": len(rows),
            "importance": importance,
            "max_additivity_error": float(errors.max()),
        },
    )
    write(
        OUT / "shap_local_example.json",
        {
            "name": rows[0]["name"],
            "ecosystem": rows[0]["ecosystem"],
            **ex.local(rows[0]),
        },
    )
    meta["shap"] = {
        "method": ex.method,
        "scale": ex.scale,
        "background_rows": len(background),
        "evaluated_rows": len(rows),
        "max_additivity_error": float(errors.max()),
        "mean_explanation_ms": ms,
    }
    np.savez_compressed(
        RAW / "shap_arrays.npz",
        values=values,
        bases=bases,
        outputs=outputs,
        features=matrix.toarray() if hasattr(matrix, "toarray") else matrix,
    )
    # True sparse-feature SHAP plots show the most important original character/numeric features.
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    dense = matrix.toarray() if hasattr(matrix, "toarray") else matrix
    explanation = shap.Explanation(
        values=values, base_values=bases, data=dense, feature_names=ex.names
    )
    shap.plots.beeswarm(explanation, max_display=15, show=False)
    plt.title("Phase 6.1 actual SHAP: " + ex.scale)
    for ext in ["png", "svg"]:
        plt.savefig(OUT / ("shap_beeswarm." + ext), bbox_inches="tight", dpi=160)
    plt.close("all")
    shap.plots.waterfall(explanation[0], max_display=12, show=False)
    for ext in ["png", "svg"]:
        plt.savefig(OUT / ("shap_waterfall." + ext), bbox_inches="tight", dpi=160)
    plt.close("all")
    local_timings = []
    for row in rows[:20]:
        begin = perf_counter()
        ex.local(row)
        local_timings.append((perf_counter() - begin) * 1000)
    local_median_ms = float(np.median(local_timings))
    evaluation = json.loads((OUT / "evaluation.json").read_text())
    selection = evaluation["selection"]
    train = [r for r in data["rows"] if r["split"] == "train"]
    y = [r["label"] for r in train]
    with threadpool_limits(limits=1):
        replica = clone(final.model).fit(train, y)
    delta = float(
        np.max(
            np.abs(
                replica.predict_proba(rows)[:, 1]
                - final.model.predict_proba(rows)[:, 1]
            )
        )
    )
    estimator = getattr(final.model[-1], "estimator_", final.model[-1])
    iterations = int(getattr(estimator, "n_iter_", 0))
    max_iter = int(getattr(estimator, "max_iter", 1))
    gates = {
        "validation_gain": selection["validation"]["balanced_accuracy"]
        - selection["phase6_validation"]["balanced_accuracy"]
        >= 0.03,
        "paired_final_improvement": evaluation[
            "paired_balanced_accuracy_improvement_CI"
        ]["lower95"]
        > 0,
        "final_BA": evaluation["selected_test"]["balanced_accuracy"] >= 0.6,
        "unseen_transform_BA": evaluation["heldout_transformations"][
            "balanced_accuracy"
        ]
        >= 0.55,
        "additivity": float(errors.max()) <= 1e-5,
        "explanation_latency": local_median_ms <= 1000,
        "reproducible": delta <= 1e-8,
        "final_estimator_converged": iterations < max_iter if iterations else True,
    }
    meta["shap"]["median_local_explanation_ms"] = local_median_ms
    meta["reproducibility_max_prediction_delta"] = delta
    meta["final_estimator_iterations"] = iterations
    write(MODEL / "metadata.json", meta)
    write(OUT / "model_metadata.json", meta)
    write(
        OUT / "promotion.json",
        {
            "candidate": "synthetic-naming-v2",
            "research_gates": gates,
            "research_eligible": all(gates.values()),
            "regression_tests_required": True,
            "active_changed": False,
            "note": "Activation requires the lifecycle command after successful regression checks; failing a gate retains Phase6. No alternative is selected using final test.",
        },
    )
    trust = {
        "model_version": meta["model_version"],
        "files": {
            n: hashlib.sha256((MODEL / n).read_bytes()).hexdigest()
            for n in ["model.joblib", "metadata.json", "background.json"]
        },
    }
    from backend.app.config import ROOT

    write(ROOT / "backend/app/ml/trusted_advanced.json", trust)
    print(
        json.dumps(
            {
                "gates": gates,
                "SHAP_max_error": float(errors.max()),
                "explanation_ms": ms,
                "refit_delta": delta,
                "final_iterations": iterations,
            }
        )
    )


if __name__ == "__main__":
    run()
