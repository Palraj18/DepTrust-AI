"""Offline, bounded training entry point with data eligibility gates and new-only output.

No training is appropriate for the acquired positive-only observational cohort.
For a future adjudicated corpus, supply a manifest containing rows, license,
target, label_definition, independently_adjudicated and previously_used_test.
No registry status or metadata enters the naming-only predictors.
"""

import argparse
import hashlib
import json
from time import perf_counter

from backend.app.config import ROOT

from .prepare import OUT, validate_splits, write


def eligible(data):
    if not isinstance(data, dict):
        raise TypeError("Observations have no approved binary ground truth")
    if data.get("license") not in {
        "MIT",
        "CC0-1.0",
        "CC-BY-4.0",
        "Apache-2.0",
        "CC-BY-NC-SA-4.0",
    }:
        raise ValueError("An explicit compatible dataset license is required")
    if not data.get("independently_adjudicated") or not data.get("label_definition"):
        raise ValueError(
            "Independent adjudication and a precise label definition are required"
        )
    if data.get("target") not in {"historical_missing", "synthetic_variant"}:
        raise ValueError(
            "Unsupported target; maliciousness and vulnerabilities require a separate protocol"
        )
    if data.get("previously_used_test") is not False:
        raise ValueError("A new unconsumed independent test cohort is required")
    rows = data["rows"]
    if not 40 <= len(rows) <= 20000:
        raise ValueError("Bounded cohort requires 40 to 20000 unique rows")
    proof = validate_splits(rows)
    prompt_splits = {}
    for row in rows:
        if data["target"] == "historical_missing":
            if not all(
                row.get(key)
                for key in [
                    "prompt_id",
                    "model_id",
                    "generated_at",
                    "label_observed_at",
                ]
            ):
                raise ValueError(
                    "Historical labels need generation provenance and observation timestamps"
                )
            key = row["prompt_id"]
            if key in prompt_splits and prompt_splits[key] != row["split"]:
                raise ValueError("Prompt leakage across splits")
            prompt_splits[key] = row["split"]
    for split in ["train", "calibration", "validation", "test"]:
        subset = [row for row in rows if row["split"] == split]
        if {row["label"] for row in subset} != {0, 1} or len(
            {row["family"] for row in subset}
        ) < 3:
            raise ValueError("Every split needs both classes and independent families")
    return proof


def main(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    try:
        proof = eligible(data)
    except (ValueError, TypeError, KeyError) as error:
        status = {
            "status": "blocked_by_data",
            "new_models_trained": 0,
            "reason": str(error),
            "dataset_sha256": digest,
            "stable_fallback": "synthetic-naming-v1",
            "automatic_promotion": False,
        }
        write("training_status.json", status)
        print(json.dumps(status))
        return
    # Imports and fitting happen only after eligibility succeeds.
    import joblib
    import numpy as np
    from sklearn.metrics import balanced_accuracy_score, brier_score_loss
    from threadpoolctl import threadpool_limits

    from backend.researchlab.phase6_1.train import metrics, pipeline

    destination = ROOT / "models" / ("phase9-" + digest[:12])
    result_path = OUT / ("training-" + digest[:12] + ".json")
    if destination.exists() or result_path.exists():
        raise FileExistsError(
            "Preserve existing fitted artifacts; choose a genuinely new corpus"
        )
    destination.mkdir()
    subsets = {
        split: [r for r in data["rows"] if r["split"] == split]
        for split in ["train", "calibration", "validation", "test"]
    }
    y = {split: np.array([r["label"] for r in rows]) for split, rows in subsets.items()}
    results = []
    started = perf_counter()
    with threadpool_limits(limits=1):
        for name, kind in [
            ("Logistic Regression", "hybrid"),
            ("Random Forest", "numeric"),
            ("Extra Trees", "numeric"),
            ("Linear SVM", "hybrid"),
            ("XGBoost", "numeric"),
            ("LightGBM", "numeric"),
            ("Logistic Regression", "text"),
        ]:
            if perf_counter() - started > 900:
                break
            estimator = pipeline(name, kind)
            before = perf_counter()
            estimator.fit(subsets["train"], y["train"])
            probability = estimator.predict_proba(subsets["validation"])[:, 1]
            results.append(
                {
                    "algorithm": name,
                    "representation": kind,
                    "validation_BA": float(
                        balanced_accuracy_score(y["validation"], probability >= 0.5)
                    ),
                    "validation_Brier": float(
                        brier_score_loss(y["validation"], probability)
                    ),
                    "fit_seconds": perf_counter() - before,
                }
            )
            joblib.dump(
                estimator,
                destination / (name.replace(" ", "-") + "-" + kind + ".joblib"),
            )
        # Freeze selection on validation before reading any test predictions.
        winner = max(
            results, key=lambda row: (row["validation_BA"], -row["validation_Brier"])
        )
        selected = joblib.load(
            destination
            / (
                winner["algorithm"].replace(" ", "-")
                + "-"
                + winner["representation"]
                + ".joblib"
            )
        )
        evaluation = metrics(
            subsets["test"], selected.predict_proba(subsets["test"])[:, 1]
        )
    write(
        result_path.name,
        {
            "proof": proof,
            "dataset_sha256": digest,
            "target": data["target"],
            "configurations": results,
            "selection": winner,
            "test": evaluation,
            "calibration": "Not fitted; held-out calibration split retained for a separately specified calibration study",
            "automatic_promotion": False,
        },
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--dataset",
        type=lambda p: (ROOT / p).resolve(),
        default=OUT / "external/observations.json",
    )
    main(parser.parse_args().dataset)
