"""CPU model comparison; selection uses validation only, followed by frozen test evaluation."""

import hashlib
import importlib.metadata
import json
from time import perf_counter

import joblib
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.ensemble import ExtraTreesClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    balanced_accuracy_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_recall_curve,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC
from threadpoolctl import threadpool_limits
from xgboost import XGBClassifier

from backend.app.config import ROOT
from backend.app.ml.explain import explain_matrix, make_explainer
from backend.app.ml.features import FEATURES, VERSION, extract
from backend.app.models import utcnow

from .prepare import OUT, RAW

MODEL_DIR = ROOT / "models/phase6-naming-v1"


def score(y, probability, threshold):
    pred = np.asarray(probability) >= threshold
    tn, fp, fn, tp = confusion_matrix(y, pred, labels=[0, 1]).ravel()
    precision, recall, cuts = precision_recall_curve(y, probability)
    return {
        "n": len(y),
        "accuracy": accuracy_score(y, pred),
        "balanced_accuracy": balanced_accuracy_score(y, pred),
        "precision": precision_score(y, pred, zero_division=0),
        "recall": recall_score(y, pred, zero_division=0),
        "f1": f1_score(y, pred, zero_division=0),
        "false_positive_rate": float(fp / (fp + tn)) if fp + tn else None,
        "false_negative_rate": float(fn / (fn + tp)) if fn + tp else None,
        "confusion_matrix": [[int(tn), int(fp)], [int(fn), int(tp)]],
        "roc_auc": roc_auc_score(y, probability),
        "pr_auc_average_precision": average_precision_score(y, probability),
        "brier_score": brier_score_loss(y, probability),
        "threshold": threshold,
        "coverage_outside_abstention_band": float(
            np.mean(np.abs(probability - threshold) > 0.1)
        ),
        "precision_recall_curve": {
            "precision": precision.tolist(),
            "recall": recall.tolist(),
            "thresholds": cuts.tolist(),
        },
    }


def train():
    OUT.mkdir(parents=True, exist_ok=True)
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    dataset = json.loads((RAW / "dataset.json").read_text())
    rows = dataset["rows"]
    frame = pd.DataFrame(
        [extract(r["ecosystem"], r["name"]) for r in rows], columns=FEATURES
    )
    X = frame.to_numpy(dtype=float)
    y = np.asarray([r["label"] for r in rows])
    indexes = {
        s: np.asarray([i for i, r in enumerate(rows) if r["split"] == s])
        for s in ["train", "validation", "test"]
    }
    a, v, t = (indexes[s] for s in ["train", "validation", "test"])
    candidates = []
    for c in [0.1, 1.0]:
        candidates.append(
            (
                "Logistic Regression",
                {"C": c},
                make_pipeline(
                    StandardScaler(),
                    LogisticRegression(
                        C=c, class_weight="balanced", max_iter=1000, random_state=42
                    ),
                ),
            )
        )
    for depth in [4, 8]:
        candidates += [
            (
                "Random Forest",
                {"max_depth": depth},
                RandomForestClassifier(
                    n_estimators=128,
                    max_depth=depth,
                    min_samples_leaf=3,
                    class_weight="balanced",
                    random_state=42,
                    n_jobs=1,
                ),
            ),
            (
                "Extra Trees",
                {"max_depth": depth},
                ExtraTreesClassifier(
                    n_estimators=128,
                    max_depth=depth,
                    min_samples_leaf=3,
                    class_weight="balanced",
                    random_state=42,
                    n_jobs=1,
                ),
            ),
        ]
    for depth in [2, 4]:
        candidates.append(
            (
                "XGBoost",
                {"max_depth": depth},
                XGBClassifier(
                    n_estimators=100,
                    max_depth=depth,
                    learning_rate=0.05,
                    subsample=0.8,
                    colsample_bytree=0.9,
                    random_state=42,
                    n_jobs=1,
                    tree_method="hist",
                    eval_metric="logloss",
                    scale_pos_weight=float(np.sum(y[a] == 0) / np.sum(y[a] == 1)),
                ),
            )
        )
    for c in [1.0, 5.0]:
        candidates.append(
            (
                "Support Vector Machine",
                {"C": c},
                make_pipeline(
                    StandardScaler(),
                    SVC(
                        C=c,
                        kernel="rbf",
                        class_weight="balanced",
                        probability=True,
                        random_state=42,
                    ),
                ),
            )
        )
    fitted = []
    tuning = []
    with threadpool_limits(limits=1):
        for name, params, model in candidates:
            started = perf_counter()
            model.fit(X[a], y[a])
            elapsed = (perf_counter() - started) * 1000
            p = model.predict_proba(X[v])[:, 1]
            threshold = max(
                [0.3, 0.4, 0.5, 0.6, 0.7],
                key=lambda q: (
                    balanced_accuracy_score(y[v], p >= q),
                    f1_score(y[v], p >= q),
                ),
            )
            metrics = score(y[v], p, threshold)
            rank = (metrics["balanced_accuracy"], metrics["f1"])
            fitted.append((rank, name, params, model, threshold, elapsed, metrics))
            tuning.append(
                {
                    "algorithm": name,
                    "parameters": params,
                    "validation": metrics,
                    "training_ms": elapsed,
                }
            )
            print(
                name,
                params,
                "validation balanced accuracy",
                round(metrics["balanced_accuracy"], 4),
                flush=True,
            )
        # Pick configuration per algorithm and the overall winner WITHOUT touching test labels.
        per_algorithm = [
            max([r for r in fitted if r[1] == name], key=lambda r: r[0])
            for name in sorted({r[1] for r in fitted})
        ]
        selected = max(per_algorithm, key=lambda r: r[0])
        _, name, params, model, threshold, elapsed, _validation = selected
        comparison = []
        ledgers = []
        for _, algorithm, hp, fitted_model, q, training_ms, val in per_algorithm:
            candidate_dir = MODEL_DIR / "candidates"
            candidate_dir.mkdir(exist_ok=True)
            joblib.dump(
                fitted_model,
                candidate_dir / (algorithm.lower().replace(" ", "-") + ".joblib"),
                compress=3,
            )
            started = perf_counter()
            probability = fitted_model.predict_proba(X[t])[:, 1]
            latency = (perf_counter() - started) * 1000 / len(t)
            comparison.append(
                {
                    "algorithm": algorithm,
                    "parameters": hp,
                    "validation": val,
                    "test": score(y[t], probability, q),
                    "training_ms": training_ms,
                    "prediction_ms_per_sample": latency,
                    "selected": algorithm == name,
                }
            )
            ledgers.extend(
                {
                    "algorithm": algorithm,
                    "name": rows[i]["name"],
                    "ecosystem": rows[i]["ecosystem"],
                    "family": rows[i]["family"],
                    "truth": int(y[i]),
                    "score": float(probability[j]),
                    "predicted": int(probability[j] >= q),
                }
                for j, i in enumerate(t)
            )
        for label, probability in [
            ("Majority (non-ML)", np.full(len(t), float(np.mean(y[a]) >= 0.5))),
            (
                "Fixed naming rules (non-ML)",
                np.asarray(
                    [
                        float(
                            r["digit_ratio"] > 0.2
                            or r["triple_repeat"]
                            or r["separator_ratio"] > 0.25
                        )
                        for r in frame.iloc[t].to_dict("records")
                    ]
                ),
            ),
        ]:
            comparison.append(
                {
                    "algorithm": label,
                    "test": score(y[t], probability, 0.5),
                    "selected": False,
                    "parameters": {},
                    "training_ms": 0,
                    "prediction_ms_per_sample": None,
                }
            )
        # Reproduction check does not change selection or tune against the test output.
        replica = clone(model).fit(X[a], y[a])
        delta = float(
            np.max(
                np.abs(
                    replica.predict_proba(X[t])[:, 1] - model.predict_proba(X[t])[:, 1]
                )
            )
        )
        background = X[
            np.random.default_rng(42).choice(a, size=min(32, len(a)), replace=False)
        ]
        explainer = make_explainer(model, background, name)
        explain_indexes = t[: min(64, len(t))]
        started = perf_counter()
        shap_values, bases = explain_matrix(explainer, X[explain_indexes], name)
        shap_ms = (perf_counter() - started) * 1000 / len(explain_indexes)
        p = model.predict_proba(X[explain_indexes])[:, 1]
        error = float(np.max(np.abs(bases + shap_values.sum(axis=1) - p)))
        if error > 1e-5:
            raise ValueError("SHAP probability additivity check failed")
        global_importance = sorted(
            [
                {"feature": f, "mean_abs_shap": float(np.abs(shap_values[:, j]).mean())}
                for j, f in enumerate(FEATURES)
            ],
            key=lambda r: -r["mean_abs_shap"],
        )
        example = int(np.argmax(p))
        local = {
            "ecosystem": rows[explain_indexes[example]]["ecosystem"],
            "name": rows[explain_indexes[example]]["name"],
            "base_value": float(bases[example]),
            "model_output": float(p[example]),
            "features": [
                {
                    "feature": f,
                    "value": float(X[explain_indexes[example], j]),
                    "contribution": float(shap_values[example, j]),
                }
                for j, f in enumerate(FEATURES)
            ],
        }
    joblib.dump(model, MODEL_DIR / "model.joblib", compress=3)
    np.savez_compressed(MODEL_DIR / "background.npz", background=background)
    np.savez_compressed(
        RAW / "shap_arrays.npz",
        values=shap_values,
        bases=bases,
        features=X[explain_indexes],
    )
    versions = {
        p: importlib.metadata.version(p)
        for p in [
            "scikit-learn",
            "xgboost",
            "numpy",
            "scipy",
            "joblib",
            "shap",
            "rapidfuzz",
        ]
    }
    meta = {
        "schema_version": 1,
        "model_version": "synthetic-naming-v1",
        "trained_at": utcnow().isoformat(),
        "algorithm": name,
        "parameters": params,
        "target": dataset["target"],
        "features": list(FEATURES),
        "feature_version": VERSION,
        "threshold": threshold,
        "abstention_half_width": 0.1,
        "synthetic": True,
        "training_feature_bounds": {
            f: [float(X[a, i].min()), float(X[a, i].max())]
            for i, f in enumerate(FEATURES)
        },
        "probability_interpretation": "Uncalibrated model probability of the generator-defined class, NOT security, malware or AI-hallucination probability.",
        "versions": versions,
        "dataset_sha256": hashlib.sha256(
            (RAW / "dataset.json").read_bytes()
        ).hexdigest(),
        "selected_using": "validation balanced accuracy, then F1; test not used for selection",
        "reproducibility_max_prediction_delta": delta,
        "shap": {
            "method": "TreeExplainer interventional"
            if name in {"Random Forest", "Extra Trees", "XGBoost"}
            else "PermutationExplainer",
            "scale": "synthetic-positive probability",
            "background_rows": len(background),
            "evaluated_rows": len(explain_indexes),
            "max_additivity_error": error,
            "mean_explanation_ms": shap_ms,
        },
        "limitations": json.loads((OUT / "dataset_audit.json").read_text())[
            "limitations"
        ]
        + [
            "Family-heldout synthetic evaluation is not independent real-world validation.",
            "Predicted probabilities have not been independently calibrated; Brier scores are descriptive, not certification.",
            "No case is declared safe or malicious from this model.",
        ],
    }
    (MODEL_DIR / "metadata.json").write_text(
        json.dumps(meta, indent=2), encoding="utf-8"
    )
    (OUT / "model_metadata.json").write_text(
        json.dumps(meta, indent=2), encoding="utf-8"
    )
    trust = {
        "model_version": meta["model_version"],
        "files": {
            file: hashlib.sha256((MODEL_DIR / file).read_bytes()).hexdigest()
            for file in ["model.joblib", "background.npz", "metadata.json"]
        },
    }
    (ROOT / "backend/app/ml/trusted_artifacts.json").write_text(
        json.dumps(trust, indent=2), encoding="utf-8"
    )
    evaluation = {
        "target": dataset["target"],
        "synthetic": True,
        "selected_model": name,
        "selection": meta["selected_using"],
        "comparison": comparison,
        "tuning": tuning,
        "limitations": meta["limitations"],
    }
    (OUT / "evaluation.json").write_text(
        json.dumps(evaluation, indent=2), encoding="utf-8"
    )
    pd.DataFrame(
        [
            {
                **{
                    k: r[k]
                    for k in [
                        "algorithm",
                        "selected",
                        "training_ms",
                        "prediction_ms_per_sample",
                    ]
                },
                **{k: v for k, v in r["test"].items() if isinstance(v, (int, float))},
            }
            for r in comparison
        ]
    ).to_csv(OUT / "model_comparison.csv", index=False)
    (OUT / "test_predictions.json").write_text(
        json.dumps(ledgers, indent=2), encoding="utf-8"
    )
    (OUT / "shap_global.json").write_text(
        json.dumps(
            {
                "model_version": meta["model_version"],
                "scale": meta["shap"]["scale"],
                "rows": len(explain_indexes),
                "importance": global_importance,
                "max_additivity_error": error,
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    (OUT / "shap_local_example.json").write_text(
        json.dumps(local, indent=2), encoding="utf-8"
    )
    print(
        "SELECTED",
        name,
        "test",
        next(r["test"]["balanced_accuracy"] for r in comparison if r["selected"]),
        "SHAP max error",
        error,
        "reproduction delta",
        delta,
    )


if __name__ == "__main__":
    train()
