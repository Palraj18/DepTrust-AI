"""Bounded grouped search, OOF ensembles, separate calibration and once-frozen final tests."""

import hashlib
import importlib.metadata
import json
from time import perf_counter

import joblib
import numpy as np
import pandas as pd
from catboost import CatBoostClassifier
from lightgbm import LGBMClassifier
from sklearn.base import clone
from sklearn.ensemble import ExtraTreesClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    balanced_accuracy_score,
    brier_score_loss,
    matthews_corrcoef,
    roc_curve,
)
from sklearn.model_selection import ParameterSampler, StratifiedGroupKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC, LinearSVC
from threadpoolctl import threadpool_limits
from xgboost import XGBClassifier

from backend.app.config import ROOT
from backend.app.ml.advanced_explain import feature_names
from backend.app.ml.advanced_features import (
    ADVANCED_FEATURES,
    VERSION,
    numeric_features,
    representation,
)
from backend.app.ml.advanced_models import (
    FrozenCalibration,
    FrozenEnsemble,
    ScoreProbability,
    calibration_input,
)
from backend.app.ml.features import FEATURES, extract
from backend.app.ml.runtime import NamingModel
from backend.app.models import utcnow
from backend.researchlab.phase6.train import score

from .prepare import OUT, RAW, SEED, write

MODEL = ROOT / "models/phase6_1-naming-v2"


def metrics(rows, probability, threshold=0.5):
    y = np.array([r["label"] for r in rows])
    p = np.asarray(probability)
    result = score(y, p, threshold)
    result["mcc"] = float(matthews_corrcoef(y, p >= threshold))
    bins = []
    ece = 0.0
    for lo in np.linspace(0, 0.9, 10):
        mask = (p >= lo) & (p < lo + 0.1 if lo < 0.89 else p <= 1)
        if not mask.any():
            continue
        mean = float(p[mask].mean())
        frequency = float(y[mask].mean())
        ece += mask.mean() * abs(mean - frequency)
        bins.append(
            {
                "mean_probability": mean,
                "observed_fraction": frequency,
                "n": int(mask.sum()),
            }
        )
    result["expected_calibration_error_10_bins"] = float(ece)
    result["calibration_curve"] = bins
    fpr, tpr, cuts = roc_curve(y, p)
    result["roc_curve"] = {
        "fpr": fpr.tolist(),
        "tpr": tpr.tolist(),
        "thresholds": [float(x) if np.isfinite(x) else None for x in cuts],
    }
    return result


def baseline_probability(model, rows):
    return model.model.predict_proba(
        np.asarray(
            [[extract(r["ecosystem"], r["name"])[f] for f in FEATURES] for r in rows]
        )
    )[:, 1]


def bootstrap(rows, p, q, baseline=None, repetitions=500):
    groups = np.array([r["family"] for r in rows])
    unique = sorted(set(groups))
    y = np.array([r["label"] for r in rows])
    rng = np.random.default_rng(SEED)
    indexes = {g: np.flatnonzero(groups == g) for g in unique}
    values = []
    for _ in range(repetitions):
        ids = np.concatenate(
            [indexes[g] for g in rng.choice(unique, len(unique), replace=True)]
        )
        value = balanced_accuracy_score(y[ids], p[ids] >= q)
        if baseline is not None:
            value -= balanced_accuracy_score(y[ids], baseline[ids] >= 0.5)
        values.append(value)
    return {
        "method": "500 family-cluster bootstrap replicates, paired when comparing models",
        "lower95": float(np.quantile(values, 0.025)),
        "upper95": float(np.quantile(values, 0.975)),
        "repetitions": repetitions,
    }


def pipeline(name, kind="numeric"):
    models = {
        "Logistic Regression": LogisticRegression(
            C=1, class_weight="balanced", max_iter=1000, random_state=SEED
        ),
        "Random Forest": RandomForestClassifier(
            n_estimators=96,
            max_depth=8,
            min_samples_leaf=3,
            class_weight="balanced",
            n_jobs=1,
            random_state=SEED,
        ),
        "Extra Trees": ExtraTreesClassifier(
            n_estimators=96,
            max_depth=12,
            min_samples_leaf=3,
            class_weight="balanced",
            n_jobs=1,
            random_state=SEED,
        ),
        "XGBoost": XGBClassifier(
            n_estimators=120,
            max_depth=3,
            learning_rate=0.05,
            subsample=0.85,
            colsample_bytree=0.85,
            scale_pos_weight=0.5,
            n_jobs=1,
            random_state=SEED,
            tree_method="hist",
        ),
        "SVM RBF": ScoreProbability(
            SVC(C=1, class_weight="balanced", random_state=SEED)
        ),
        "Linear SVM": ScoreProbability(
            LinearSVC(C=0.3, class_weight="balanced", random_state=SEED, max_iter=5000)
        ),
        "LightGBM": LGBMClassifier(
            n_estimators=120,
            max_depth=5,
            num_leaves=15,
            learning_rate=0.05,
            class_weight="balanced",
            verbosity=-1,
            n_jobs=1,
            random_state=SEED,
        ),
        "CatBoost": CatBoostClassifier(
            iterations=120,
            depth=4,
            learning_rate=0.05,
            auto_class_weights="Balanced",
            verbose=False,
            thread_count=1,
            random_seed=SEED,
            allow_writing_files=False,
        ),
    }
    steps = [("features", representation(kind))]
    if name in {"Logistic Regression", "SVM RBF", "Linear SVM"} and kind in {
        "numeric",
        "legacy",
        "no_similarity",
    }:
        steps.append(("scale", StandardScaler()))
    return Pipeline([*steps, ("classifier", models[name])])


def train():
    started = perf_counter()
    MODEL.mkdir(parents=True, exist_ok=True)
    dataset = json.loads((RAW / "dataset.json").read_text())
    rows = dataset["rows"]
    sets = {
        s: [r for r in rows if r["split"] == s]
        for s in ["train", "calibration", "validation", "test"]
    }
    a = sets["train"]
    cal = sets["calibration"]
    v = sets["validation"]
    t = sets["test"]
    y = np.array([r["label"] for r in a])
    groups = [r["family"] for r in a]
    folds = list(
        StratifiedGroupKFold(3, shuffle=True, random_state=SEED).split(a, y, groups)
    )
    write(
        OUT / "cv_manifest.json",
        [
            {
                "fold": j,
                "train_families": sorted({groups[i] for i in tr}),
                "validation_families": sorted({groups[i] for i in va}),
            }
            for j, (tr, va) in enumerate(folds)
        ],
    )
    configurations = {
        "Logistic Regression": {"classifier__C": [0.1, 1]},
        "Random Forest": {"classifier__max_depth": [6, 12]},
        "Extra Trees": {"classifier__max_depth": [8, 16]},
        "XGBoost": {"classifier__max_depth": [2, 4]},
        "SVM RBF": {"classifier__estimator__C": [0.5, 3]},
        "Linear SVM": {"classifier__estimator__C": [0.1, 1]},
        "LightGBM": {"classifier__num_leaves": [7, 23]},
        "CatBoost": {"classifier__depth": [4, 6]},
    }
    best = []
    trials = []
    with threadpool_limits(limits=1):
        for name, grid in configurations.items():
            kind = (
                "hybrid" if name in {"Logistic Regression", "Linear SVM"} else "numeric"
            )
            candidates = []
            for params in ParameterSampler(grid, n_iter=2, random_state=SEED):
                if perf_counter() - started > 1800:
                    raise TimeoutError("Predeclared training budget exceeded")
                model = pipeline(name, kind).set_params(**params)
                oof = np.zeros(len(a))
                fold_scores = []
                fit_start = perf_counter()
                for tr, va in folds:
                    fitted = clone(model).fit([a[i] for i in tr], y[tr])
                    p = fitted.predict_proba([a[i] for i in va])[:, 1]
                    oof[va] = p
                    fold_scores.append(float(balanced_accuracy_score(y[va], p >= 0.5)))
                record = {
                    "algorithm": name,
                    "representation": kind,
                    "parameters": params,
                    "fold_scores": fold_scores,
                    "cv_balanced_accuracy": float(np.mean(fold_scores)),
                    "cv_std": float(np.std(fold_scores)),
                    "cv_training_ms": (perf_counter() - fit_start) * 1000,
                }
                trials.append(record)
                candidates.append((record, model, oof))
                print(
                    name,
                    params,
                    "CV",
                    round(record["cv_balanced_accuracy"], 4),
                    flush=True,
                )
            record, model, oof = max(
                candidates, key=lambda r: r[0]["cv_balanced_accuracy"]
            )
            fit_start = perf_counter()
            model.fit(a, y)
            record["training_ms"] = (perf_counter() - fit_start) * 1000
            best.append((record, model, oof))
            joblib.dump(
                model, MODEL / (name.lower().replace(" ", "-") + ".joblib"), compress=3
            )
        best.sort(key=lambda r: r[0]["cv_balanced_accuracy"], reverse=True)
        winner, base, oof = best[0]
        # Independent validation compares complementary top-three models. Meta model sees only OOF predictions.
        top = best[:3]
        oof_matrix = np.column_stack([x[2] for x in top])
        meta = LogisticRegression(class_weight="balanced", random_state=SEED).fit(
            oof_matrix, y
        )
        ensembles = []
        validation_base = metrics(v, base.predict_proba(v)[:, 1])["balanced_accuracy"]
        for method in ["soft", "hard", "stacking"]:
            ensemble = FrozenEnsemble(
                [x[1] for x in top], method, meta if method == "stacking" else None
            )
            r = {
                "algorithm": method + " ensemble",
                "validation": metrics(v, ensemble.predict_proba(v)[:, 1]),
                "components": [x[0]["algorithm"] for x in top],
                "meta_training": "Group-disjoint OOF predictions only"
                if method == "stacking"
                else "fixed equal weights",
                "retained": False,
            }
            # Complexity gate: require >=2 percentage points validation gain; no test-based selection.
            if r["validation"]["balanced_accuracy"] >= validation_base + 0.02:
                validation_base = r["validation"]["balanced_accuracy"]
                base = ensemble
                winner = {
                    **winner,
                    "algorithm": r["algorithm"],
                    "representation": "ensemble",
                }
                r["retained"] = True
            ensembles.append(r)
        # Ablations use grouped CV of the fixed LR family, and cannot alter the frozen winner.
        ablations = []
        for kind in ["legacy", "numeric", "no_similarity", "text", "hybrid"]:
            scores = []
            for tr, va in folds:
                ab = pipeline("Logistic Regression", kind).fit(
                    [a[i] for i in tr], y[tr]
                )
                scores.append(
                    float(
                        balanced_accuracy_score(
                            y[va], ab.predict_proba([a[i] for i in va])[:, 1] >= 0.5
                        )
                    )
                )
            ablations.append(
                {
                    "representation": kind,
                    "algorithm": "Logistic Regression C=1",
                    "fold_scores": scores,
                    "cv_balanced_accuracy": float(np.mean(scores)),
                }
            )
        # Group-aware learning curve on the selected individual architecture; fixed final CV fold.
        curve = []
        tr, va = folds[0]
        unique = sorted({groups[i] for i in tr})
        rng = np.random.default_rng(SEED)
        rng.shuffle(unique)
        for fraction in [0.25, 0.5, 1.0]:
            subset = set(unique[: max(2, int(len(unique) * fraction))])
            ids = [i for i in tr if groups[i] in subset]
            learning = clone(best[0][1]).fit([a[i] for i in ids], y[ids])
            curve.append(
                {
                    "fraction": fraction,
                    "rows": len(ids),
                    "train_BA": float(
                        balanced_accuracy_score(
                            y[ids],
                            learning.predict_proba([a[i] for i in ids])[:, 1] >= 0.5,
                        )
                    ),
                    "group_validation_BA": float(
                        balanced_accuracy_score(
                            y[va],
                            learning.predict_proba([a[i] for i in va])[:, 1] >= 0.5,
                        )
                    ),
                }
            )
        raw_val = base.predict_proba(v)[:, 1]
        calibrator = LogisticRegression(C=1000, random_state=SEED).fit(
            calibration_input(base, cal), [r["label"] for r in cal]
        )
        calibrated = FrozenCalibration(base, calibrator)
        val_cal = calibrated.predict_proba(v)[:, 1]
        use_calibration = brier_score_loss(
            [r["label"] for r in v], val_cal
        ) < brier_score_loss([r["label"] for r in v], raw_val)
        final = calibrated if use_calibration else FrozenCalibration(base)
        val_p = final.predict_proba(v)[:, 1]
        thresholds = [
            {"threshold": float(q), "validation": metrics(v, val_p, q)}
            for q in np.linspace(0.3, 0.8, 26)
        ]
        threshold = max(
            thresholds,
            key=lambda r: (r["validation"]["balanced_accuracy"], r["validation"]["f1"]),
        )["threshold"]
        previous = NamingModel()
        assert previous.available
        val_previous = baseline_probability(previous, v)
        # Freeze choices BEFORE evaluating final labels.
        decision = {
            "algorithm": winner["algorithm"],
            "representation": winner["representation"],
            "parameters": winner["parameters"],
            "threshold": threshold,
            "calibrated": use_calibration,
            "validation": metrics(v, val_p, threshold),
            "phase6_validation": metrics(v, val_previous, 0.5),
            "selection": "3-fold grouped CV; ensemble/calibration/threshold decisions on separate validation families only",
            "calibration_parameters": {
                "coefficient": float(calibrator.coef_[0, 0]),
                "intercept": float(calibrator.intercept_[0]),
            }
            if use_calibration
            else None,
        }
        write(OUT / "frozen_selection.json", decision)
        joblib.dump(final, MODEL / "model.joblib", compress=3)
        # Test starts here. No further training/configuration decisions below.
        comparison = []
        ledgers = []
        for record, model, _ in best:
            begin = perf_counter()
            p = model.predict_proba(t)[:, 1]
            duration = (perf_counter() - begin) * 1000 / len(t)
            comparison.append(
                {**record, "test": metrics(t, p), "prediction_ms_per_sample": duration}
            )
        p = final.predict_proba(t)[:, 1]
        previous_p = baseline_probability(previous, t)
        final_metrics = metrics(t, p, threshold)
        final_metrics["balanced_accuracy_CI"] = bootstrap(t, p, threshold)
        delta = bootstrap(t, p, threshold, previous_p)
        hold = dataset["heldout_transformations"]
        hp = final.predict_proba(hold)[:, 1]
        subgroup = {
            e: metrics(
                [r for r in t if r["ecosystem"] == e],
                p[[r["ecosystem"] == e for r in t]],
                threshold,
            )
            for e in ["npm", "PyPI"]
        }
        transformation = {
            op: metrics(
                [r for r in t if r["transformation"] in ["original", op]],
                p[[r["transformation"] in ["original", op] for r in t]],
                threshold,
            )
            for op in sorted({r["transformation"] for r in t} - {"original"})
        }
        # Non-ML predictions use fixed rules, not test-fitted cutoffs.
        rule = np.array(
            [
                float(
                    numeric_features(r["ecosystem"], r["name"])["triple_repeat"]
                    or numeric_features(r["ecosystem"], r["name"])["digit_ratio"] > 0.2
                )
                for r in t
            ]
        )
        similarity = np.array(
            [
                float(
                    numeric_features(r["ecosystem"], r["name"])[
                        "nearest_anchor_distance"
                    ]
                    <= 2
                    and numeric_features(r["ecosystem"], r["name"])[
                        "nearest_anchor_distance"
                    ]
                    > 0
                )
                for r in t
            ]
        )
        baselines = {
            "phase6_frozen": metrics(t, previous_p, 0.5),
            "majority": metrics(t, np.ones(len(t))),
            "fixed_lexical": metrics(t, rule),
            "fixed_anchor_similarity": metrics(t, similarity),
        }
        for row, value, oldp in zip(t, p, previous_p, strict=True):
            ledgers.append(
                {
                    **row,
                    "probability": float(value),
                    "phase6_probability": float(oldp),
                    "predicted": int(value >= threshold),
                    "error": bool((value >= threshold) != row["label"]),
                }
            )
        errors = [r for r in ledgers if r["error"]]
        write(
            OUT / "evaluation.json",
            {
                "synthetic": True,
                "target": decision.get(
                    "target",
                    "generated naming variant versus unaltered registry-listed reference",
                ),
                "selected_model": winner["algorithm"],
                "selection": decision,
                "comparison": comparison,
                "selected_test": final_metrics,
                "phase6_same_holdout": baselines["phase6_frozen"],
                "paired_balanced_accuracy_improvement_CI": delta,
                "baselines": baselines,
                "ecosystems": subgroup,
                "transformations": transformation,
                "heldout_transformations": metrics(hold, hp, threshold),
                "limitations": json.loads((OUT / "dataset_audit.json").read_text())[
                    "limitations"
                ],
            },
        )
        write(OUT / "tuning.json", trials)
        write(OUT / "ensembles.json", ensembles)
        write(OUT / "ablation.json", ablations)
        write(OUT / "learning_curve.json", curve)
        write(
            OUT / "calibration.json",
            {
                "chosen": use_calibration,
                "raw_validation": metrics(v, raw_val),
                "calibrated_validation": metrics(v, val_cal),
                "test": final_metrics,
                "threshold_analysis": thresholds,
                "calibration_families": len({r["family"] for r in cal}),
                "threshold_families": len({r["family"] for r in v}),
            },
        )
        write(OUT / "test_predictions.json", ledgers)
        write(
            OUT / "error_analysis.json",
            {
                "false_positives": sum(r["label"] == 0 for r in errors),
                "false_negatives": sum(r["label"] == 1 for r in errors),
                "by_ecosystem": {
                    e: sum(r["ecosystem"] == e for r in errors) for e in ["npm", "PyPI"]
                },
                "examples": errors[:40],
                "interpretation": "Errors concern generator-origin labels, not maliciousness. Broad source diversity and held-out families challenge naming generalization.",
            },
        )
        write(
            OUT / "oof_provenance.json",
            {
                "rows": len(a),
                "folds": 3,
                "family_overlap": 0,
                "stacking_features": "one probability per validation-selected base model, generated while each target family was excluded from that base fit",
                "meta_training_rows": len(oof_matrix),
            },
        )
        # Candidate metadata initially remains separate; explanation and regression gates decide activation.
        metadata = {
            "model_version": "synthetic-naming-v2",
            "feature_version": VERSION,
            "target": "generated naming variant versus unaltered registry-listed reference",
            "algorithm": winner["algorithm"],
            "representation": winner["representation"],
            "threshold": threshold,
            "abstention_half_width": 0.1,
            "calibrated": use_calibration,
            "trained_at": utcnow().isoformat(),
            "training_seconds": perf_counter() - started,
            "dataset_sha256": hashlib.sha256(
                (RAW / "dataset.json").read_bytes()
            ).hexdigest(),
            "versions": {
                p: importlib.metadata.version(p)
                for p in [
                    "scikit-learn",
                    "numpy",
                    "scipy",
                    "joblib",
                    "shap",
                    "rapidfuzz",
                    "xgboost",
                    "lightgbm",
                    "catboost",
                ]
            },
            "training_feature_bounds": {
                f: [
                    min(numeric_features(r["ecosystem"], r["name"])[f] for r in a),
                    max(numeric_features(r["ecosystem"], r["name"])[f] for r in a),
                ]
                for f in ADVANCED_FEATURES
            },
            "limitations": json.loads((OUT / "dataset_audit.json").read_text())[
                "limitations"
            ],
        }
        metadata["features"] = list(ADVANCED_FEATURES)
        if hasattr(final.model, "named_steps"):
            names = feature_names(final.model)
            metadata["transformed_feature_count"] = len(names)
            metadata["transformed_feature_names_sha256"] = hashlib.sha256(
                json.dumps(names, ensure_ascii=True).encode()
            ).hexdigest()
        write(MODEL / "metadata.json", metadata)
        write(OUT / "model_metadata.json", metadata)
        # Frozen train-only background identities permit exact full-feature SHAP construction later.
        write(MODEL / "background.json", rng.choice(a, 32, replace=False).tolist())
        pd.DataFrame(
            [
                {
                    "algorithm": r["algorithm"],
                    "cv_BA": r["cv_balanced_accuracy"],
                    **{
                        k: v
                        for k, v in r["test"].items()
                        if isinstance(v, (int, float))
                    },
                }
                for r in comparison
            ]
        ).to_csv(OUT / "model_comparison.csv", index=False)
        print(
            "FINAL",
            winner["algorithm"],
            "BA",
            final_metrics["balanced_accuracy"],
            "baseline",
            baselines["phase6_frozen"]["balanced_accuracy"],
            "paired CI",
            delta,
            "seconds",
            perf_counter() - started,
            flush=True,
        )


if __name__ == "__main__":
    train()
