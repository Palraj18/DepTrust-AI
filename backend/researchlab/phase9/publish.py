"""Publish small public research aggregates; never private reports or executable models."""

import hashlib
import importlib.metadata
import json

from backend.app.config import ROOT

from .prepare import OUT, write


def read(name):
    return json.loads((OUT / name).read_text(encoding="utf-8"))


def metrics(value):
    return {
        key: item
        for key, item in value.items()
        if key not in {"precision_recall_curve", "roc_curve", "calibration_curve"}
    }


def main():
    result = read("reported/results.json")
    audit = read("reported/dataset_audit.json")
    shap = read("reported/shap.json")
    naming = read("model_comparison.json")
    model_metadata = ROOT / "models/phase9-reported-v1/metadata.json"
    if not model_metadata.exists():
        model_metadata.write_text(
            json.dumps(
                {
                    "version": "phase9-reported-v1",
                    "target": result["target"],
                    "selected": result["selection"]["algorithm"],
                    "application_active": False,
                    "source_license": "CC-BY-4.0",
                    "source_revision": read("discovery/hanan2001.json")["revision"],
                    "versions": {
                        name: importlib.metadata.version(name)
                        for name in [
                            "scikit-learn",
                            "numpy",
                            "shap",
                            "xgboost",
                            "lightgbm",
                            "joblib",
                        ]
                    },
                },
                indent=2,
            ),
            encoding="utf-8",
        )
    local = shap["local"]
    explanation = {
        "base_value": local["base"],
        "model_output": local["output"],
        "additivity_error": shap["max_additivity_error"],
        "scale": "calibrated dataset report-membership probability",
        "contributions": [
            {"feature": feature, "value": None, "contribution": value}
            for feature, value in zip(
                shap["feature_names"], local["values"], strict=True
            )
        ],
    }
    write(
        "summary.json",
        {
            "available": True,
            "version": "phase9-reported-v1",
            "active_application_model": "synthetic-naming-v1",
            "target": result["target"],
            "selected_model": result["selection"]["algorithm"],
            "promoted": False,
            "dataset": {
                "rows": audit["raw_rows"],
                "reported_malicious": audit["reported_malicious"],
                "presumed_benign": audit["presumed_benign"],
                "groups": audit["conservative_groups"],
                "license": "CC BY 4.0",
                "source": "Moufid, El Ghazouani and El Kiram (2026)",
                "source_url": "https://doi.org/10.3390/jcp6050160",
                "splits": audit["splits"],
                "supplied_split_family_overlaps": audit[
                    "supplied_split_family_overlaps"
                ],
                "cross_split_overlap_after_merge": 0,
            },
            "selected_test": metrics(result["selected_test"]),
            "ecosystems": {
                name: metrics(value) for name, value in result["ecosystems"].items()
            },
            "models": [
                {
                    "name": row["algorithm"],
                    "cv_BA": row["cv_BA"],
                    "test": metrics(row["test"]),
                    "inference_batch_ms": row["inference_batch_ms"],
                }
                for row in result["models"]
            ],
            "shap": {
                "method": shap["method"],
                "sample_rows": shap["rows"],
                "max_additivity_error": shap["max_additivity_error"],
                "local": explanation,
                "importance": sorted(
                    [
                        {"feature": feature, "mean_abs": value}
                        for feature, value in zip(
                            shap["feature_names"], shap["mean_abs_shap"], strict=True
                        )
                    ],
                    key=lambda row: -row["mean_abs"],
                )[:10],
            },
            "external_registry": {
                key: read("hybrid_comparison.json")[key]
                for key in [
                    "rows",
                    "current_registry_states",
                    "historical_registered_now",
                    "latency",
                ]
            },
            "naming_benchmark": {
                "scope": naming["scope"],
                "RF_BA": naming["active_RF"]["balanced_accuracy"],
                "candidate_BA": naming["calibrated_candidate"]["balanced_accuracy"],
                "unseen_transformations_BA": naming["candidate_unseen_transformations"][
                    "balanced_accuracy"
                ],
            },
            "limitations": [
                "Presumed benign is no known malicious report, not verified safety.",
                "Group-disjoint internal evaluation is not independent cross-source validation.",
                "The source claims publication-time reconstruction; this research did not independently reconstruct historical metadata.",
                "Ecosystem and collection-source imbalance can inflate pooled performance.",
                "Reported-malicious classification and synthetic naming assessment have different targets and cannot be compared as the same task.",
                "SHAP describes this fitted model on a small sample and does not establish malicious intent.",
                "The new research classifier is not activated for scans; current metadata is not interchangeable with publication-time features.",
            ],
        },
    )
    records = []
    for folder in [ROOT / "models/phase9-reported-v1", ROOT / "datasets/phase9"]:
        for path in sorted(folder.rglob("*")):
            if path.is_file():
                records.append(
                    {
                        "path": str(path.relative_to(ROOT)),
                        "bytes": path.stat().st_size,
                        "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                    }
                )
    write(
        "artifact_manifest.json",
        {
            "files": records,
            "active_model_unchanged": True,
            "source_models": "Locally trained only; never deserialize third-party research pickles",
        },
    )
    print("Public phase9 summary and new artifact SHA-256 manifest saved")


if __name__ == "__main__":
    main()
