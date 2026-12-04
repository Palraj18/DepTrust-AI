"""Publication-independent technical figures from actual model and SHAP arrays."""

import json

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import seaborn as sns

from backend.app.ml.explain import shap
from backend.app.ml.features import FEATURES

from .prepare import OUT, RAW


def save(name):
    plt.gcf().savefig(OUT / (name + ".png"), dpi=170, bbox_inches="tight")
    plt.gcf().savefig(OUT / (name + ".svg"), bbox_inches="tight")
    plt.close()


def main():
    study = json.loads((OUT / "evaluation.json").read_text())
    local = json.loads((OUT / "shap_local_example.json").read_text())
    with np.load(RAW / "shap_arrays.npz", allow_pickle=False) as archive:
        values, bases, matrix = archive["values"], archive["bases"], archive["features"]
    explanation = shap.Explanation(
        values=values, base_values=bases, data=matrix, feature_names=list(FEATURES)
    )
    shap.plots.beeswarm(explanation, max_display=12, show=False)
    plt.title("Actual SHAP: synthetic naming model (held-out examples)")
    save("shap_beeswarm")
    case = int(np.argmax(bases + values.sum(axis=1)))
    shap.plots.waterfall(explanation[case], max_display=12, show=False)
    plt.title("Actual local SHAP; synthetic-positive probability")
    save("shap_waterfall")
    plt.figure(figsize=(9, 4))
    data = study["comparison"]
    sns.barplot(
        x=[r["algorithm"] for r in data],
        y=[r["test"]["balanced_accuracy"] for r in data],
        color="#0e7490",
    )
    plt.xticks(rotation=25, ha="right")
    plt.ylim(0, 1)
    plt.ylabel("Held-out balanced accuracy")
    plt.title("Synthetic family-heldout comparison; not real-world detection")
    save("model_comparison")
    chosen = next(r for r in data if r.get("selected"))
    plt.figure(figsize=(5, 4))
    sns.heatmap(
        chosen["test"]["confusion_matrix"],
        annot=True,
        fmt="d",
        cmap="Blues",
        xticklabels=["Original", "Generated"],
        yticklabels=["Original", "Generated"],
    )
    plt.xlabel("Prediction")
    plt.ylabel("Actual")
    plt.title("Synthetic holdout confusion matrix")
    save("confusion_matrix")
    plt.figure(figsize=(7, 5))
    for result in data:
        curve = result["test"]["precision_recall_curve"]
        plt.plot(curve["recall"], curve["precision"], label=result["algorithm"])
    plt.xlabel("Recall")
    plt.ylabel("Precision")
    plt.title("Synthetic holdout precision-recall curves")
    plt.legend(fontsize=8)
    save("precision_recall")
    print(
        "Generated genuine model comparison, confusion, PR, SHAP waterfall and beeswarm PNG/SVG artifacts."
    )
    print(
        "Illustrative local example (highest scored of the 64 explained holdout rows):",
        local["name"],
    )


if __name__ == "__main__":
    main()
