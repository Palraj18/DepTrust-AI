"""Reuse fits for timing, cluster uncertainty and explanation plots; never refit."""

import json
from time import perf_counter

import joblib
import numpy as np
from sklearn.metrics import balanced_accuracy_score
from threadpoolctl import threadpool_limits

from backend.app.config import ROOT

from .prepare import OUT, write
from .reported import grouped_rows


def main():
    rows, indexes = grouped_rows()
    test = [rows[i] for i in indexes["test"]]
    results = json.loads((OUT / "reported/results.json").read_text())
    predictions = json.loads((OUT / "reported/test_predictions.json").read_text())
    truth = np.array([r["label"] for r in predictions])
    probability = np.array([r["score"] for r in predictions])
    threshold = results["selection"]["threshold"]
    groups = sorted({row["group"] for row in predictions})
    positions = {
        g: np.array([i for i, r in enumerate(predictions) if r["group"] == g])
        for g in groups
    }
    rng = np.random.default_rng(9001)
    bootstrap = []
    for _ in range(200):
        ids = np.concatenate(
            [positions[g] for g in rng.choice(groups, len(groups), replace=True)]
        )
        if len(set(truth[ids])) == 2:
            bootstrap.append(
                float(
                    balanced_accuracy_score(truth[ids], probability[ids] >= threshold)
                )
            )
    timing = []
    with threadpool_limits(limits=1):
        for row in results["models"]:
            model = joblib.load(
                ROOT
                / "models/phase9-reported-v1"
                / (row["algorithm"].replace(" ", "-") + ".joblib")
            )
            observations = []
            for _ in range(3):
                started = perf_counter()
                model.predict_proba(test)
                observations.append((perf_counter() - started) * 1000)
            row["inference_batch_ms"] = float(np.median(observations))
            timing.append(
                {
                    "model": row["algorithm"],
                    "rows": len(test),
                    "batch_ms": observations,
                    "median_batch_ms": row["inference_batch_ms"],
                }
            )
    write("reported/results.json", results)
    abstention = []
    for band in [0, 0.05, 0.1, 0.2]:
        mask = np.abs(probability - threshold) > band
        abstention.append(
            {
                "half_width": band,
                "coverage": float(mask.mean()),
                "covered_rows": int(mask.sum()),
                "accuracy_on_decided": float(
                    np.mean((probability[mask] >= threshold) == truth[mask])
                )
                if mask.any()
                else None,
            }
        )
    write(
        "reported/diagnostics.json",
        {
            "group_cluster_bootstrap": {
                "replicates": len(bootstrap),
                "groups": len(groups),
                "balanced_accuracy_95_percentile_interval": np.quantile(
                    bootstrap, [0.025, 0.975]
                ).tolist(),
                "scope": "Internal group-bootstrap uncertainty, not source-selection uncertainty",
            },
            "abstention": abstention,
            "timings": timing,
            "timing_scope": "Warm-process feature transformation + uncached model prediction only; 3 repeats per full test batch; not HTTP latency",
            "temporal_limitation": "Exploratory sensitivity only: primary-model configuration was selected using the main experiment, which includes later observations. This is not a new untouched chronological confirmation.",
        },
    )
    # Reuse actual selected SHAP samples for shareable local/global graphics.
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    shap = json.loads((OUT / "reported/shap.json").read_text())
    names = shap["feature_names"]
    values = np.array(shap["local"]["values"])
    order = np.argsort(-np.abs(values))
    start = shap["local"]["base"] + np.r_[0, np.cumsum(values[order])[:-1]]
    fig, ax = plt.subplots(figsize=(10, 10))
    ax.barh(
        range(len(order)),
        values[order],
        left=start,
        color=["#be123c" if x > 0 else "#0f766e" for x in values[order]],
    )
    ax.set_yticks(range(len(order)), [names[i] for i in order], fontsize=7)
    ax.axvline(shap["local"]["base"], color="gray", linestyle="--", label="Base")
    ax.axvline(shap["local"]["output"], color="black", label="Final calibrated output")
    ax.set(
        xlabel="Dataset report-membership probability units",
        title="Actual selected-model SHAP waterfall; no intent or safety conclusion",
    )
    ax.legend()
    fig.tight_layout()
    fig.savefig(OUT / "figures/reported-shap-local.png", dpi=140)
    plt.close(fig)
    print(
        "Saved models reused: inference-only timing, 200 group bootstrap replicates and SHAP waterfall"
    )
    # SHAP summary and calibration use saved computations, without refitting.
    values = np.asarray(shap["sample_contributions"])
    feature_values = np.asarray(shap["sample_feature_values"])
    order = np.argsort(np.abs(values).mean(axis=0))[-12:]
    fig, ax = plt.subplots(figsize=(9, 6))
    for y, feature in enumerate(order):
        column = feature_values[:, feature]
        colors = (column - column.min()) / max(float(np.ptp(column)), 1e-9)
        ax.scatter(
            values[:, feature],
            y + rng.normal(0, 0.09, len(column)),
            c=colors,
            cmap="coolwarm",
            vmin=0,
            vmax=1,
            s=16,
        )
    ax.set_yticks(range(len(order)), [shap["feature_names"][i] for i in order])
    ax.set(
        xlabel="Signed calibrated report-membership contribution",
        title="Actual selected SHAP: blue low / red high feature values",
    )
    fig.tight_layout()
    fig.savefig(OUT / "figures/reported-shap-summary.png", dpi=140)
    plt.close(fig)
    bins = np.minimum((probability * 10).astype(int), 9)
    occupied = [i for i in range(10) if (bins == i).any()]
    fig, ax = plt.subplots(figsize=(5, 5))
    ax.plot([0, 1], [0, 1], linestyle="--", color="gray")
    ax.plot(
        [probability[bins == i].mean() for i in occupied],
        [truth[bins == i].mean() for i in occupied],
        marker="o",
    )
    ax.set(
        xlabel="Mean calibrated score",
        ylabel="Observed source-label fraction",
        title="Held-out group calibration; not a safety probability",
    )
    fig.tight_layout()
    fig.savefig(OUT / "figures/reported-calibration.png", dpi=140)
    plt.close(fig)


if __name__ == "__main__":
    main()
