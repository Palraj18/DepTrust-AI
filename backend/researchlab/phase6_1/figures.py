"""Render saved measured experiments without fitting or changing any selection."""

import json

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

from .prepare import OUT


def save(name):
    plt.tight_layout()
    for ext in ["png", "svg"]:
        plt.savefig(OUT / (name + "." + ext), dpi=160, bbox_inches="tight")
    plt.close("all")


def run():
    e = json.loads((OUT / "evaluation.json").read_text())
    test = e["selected_test"]
    cal = json.loads((OUT / "calibration.json").read_text())
    abl = json.loads((OUT / "ablation.json").read_text())
    learning = json.loads((OUT / "learning_curve.json").read_text())
    plt.figure(figsize=(9, 5))
    labels = [r["algorithm"] for r in e["comparison"]]
    values = [r["test"]["balanced_accuracy"] for r in e["comparison"]]
    plt.barh(labels, values)
    plt.xlim(0, 1)
    plt.xlabel("Balanced accuracy, raw model at threshold0.5")
    plt.title("Phase 6.1 individual models — frozen family holdout")
    save("model_comparison")
    plt.figure(figsize=(6, 5))
    plt.imshow(test["confusion_matrix"], cmap="Blues")
    plt.xticks([0, 1], ["Original", "Generated"])
    plt.yticks([0, 1], ["Original", "Generated"])
    plt.xlabel("Predicted")
    plt.ylabel("Actual")
    for i, row in enumerate(test["confusion_matrix"]):
        for j, n in enumerate(row):
            plt.text(j, i, str(n), ha="center", va="center")
    plt.title("Selected calibrated candidate")
    save("confusion_matrix")
    plt.figure()
    plt.plot(
        test["roc_curve"]["fpr"],
        test["roc_curve"]["tpr"],
        label=f"Candidate AUC={test['roc_auc']:.3f}",
    )
    plt.plot([0, 1], [0, 1], "--", color="grey")
    plt.legend()
    plt.xlabel("False-positive rate")
    plt.ylabel("True-positive rate")
    save("roc_curve")
    plt.figure()
    plt.plot(
        test["precision_recall_curve"]["recall"],
        test["precision_recall_curve"]["precision"],
    )
    plt.axhline(2 / 3, linestyle="--", color="grey", label="Generated class prior")
    plt.legend()
    plt.xlabel("Recall")
    plt.ylabel("Precision")
    plt.title(f"Average precision={test['pr_auc_average_precision']:.3f}")
    save("precision_recall")
    plt.figure()
    for key, label in [
        ("raw_validation", "Raw validation"),
        ("calibrated_validation", "Sigmoid validation"),
        ("test", "Final candidate test"),
    ]:
        points = cal[key]["calibration_curve"]
        plt.plot(
            [r["mean_probability"] for r in points],
            [r["observed_fraction"] for r in points],
            marker="o",
            label=label,
        )
    plt.plot([0, 1], [0, 1], "--", color="grey")
    plt.legend()
    plt.xlabel("Mean predicted synthetic-class probability")
    plt.ylabel("Observed generated fraction")
    save("calibration_curve")
    plt.figure()
    plt.barh(
        [r["representation"] for r in abl], [r["cv_balanced_accuracy"] for r in abl]
    )
    plt.xlim(0, 1)
    plt.xlabel("Grouped CV balanced accuracy")
    plt.title("Fixed Logistic Regression feature ablations")
    save("feature_ablation")
    plt.figure()
    plt.plot(
        [r["rows"] for r in learning],
        [r["train_BA"] for r in learning],
        marker="o",
        label="Training",
    )
    plt.plot(
        [r["rows"] for r in learning],
        [r["group_validation_BA"] for r in learning],
        marker="o",
        label="Fixed group-validation fold",
    )
    plt.legend()
    plt.xlabel("Training rows")
    plt.ylabel("Balanced accuracy")
    plt.title("Descriptive learning curve, original solver settings")
    save("learning_curve")
    print(
        "Saved real comparison/confusion/ROC/PR/calibration/ablation/learning figures."
    )


if __name__ == "__main__":
    run()
