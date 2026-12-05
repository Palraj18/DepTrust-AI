"""Separate reported-malicious/presumed-benign experiment; never an application model."""

import hashlib
import json
from collections import Counter
from time import perf_counter

import joblib
import numpy as np
import pandas as pd
from scipy.special import logit
from sklearn.base import BaseEstimator, TransformerMixin, clone
from sklearn.ensemble import ExtraTreesClassifier, RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, brier_score_loss
from sklearn.model_selection import GroupShuffleSplit, StratifiedGroupKFold
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import LinearSVC
from threadpoolctl import threadpool_limits

from backend.app.config import ROOT
from backend.app.ml.advanced_features import (
    ADVANCED_FEATURES,
    NumericFeatures,
    representation,
)
from backend.app.ml.advanced_models import ScoreProbability
from backend.app.ml.features import family, normalize
from backend.researchlab.phase6.train import score

from .prepare import OUT, write

META = (
    "pit_n_prior_releases",
    "pit_days_since_first",
    "pit_days_since_prev",
    "pit_releases_30d",
    "pit_releases_365d",
    "pit_median_gap_days",
    "pit_std_gap_days",
    "pit_n_dependencies",
    "pit_n_maintainers",
    "pit_description_len",
    "pit_has_repository",
    "pit_has_homepage",
    "pit_has_license",
)
SEED = 9001


class EvidenceFeatures(TransformerMixin, BaseEstimator):
    def __init__(self, metadata=True):
        self.metadata = metadata

    def fit(self, X, y=None):
        self.names_ = [*ADVANCED_FEATURES, *(META if self.metadata else [])]
        return self

    def transform(self, X):
        lexical = NumericFeatures().fit_transform(X)
        if not self.metadata:
            return lexical
        metadata = np.asarray(
            [[row.get(key, np.nan) for key in META] for row in X], dtype=float
        )
        metadata[~np.isfinite(metadata)] = np.nan
        return np.column_stack([lexical, metadata])

    def get_feature_names_out(self, input_features=None):
        return np.asarray(self.names_, dtype=object)


def grouped_rows():
    source = ROOT / "datasets/phase9/DATA/dataset_versions_point_in_time.csv"
    df = pd.read_csv(source)
    assignment = pd.read_csv(source.with_name("partition_assignment.csv"))
    keys = ["package", "version", "ecosystem"]
    if df.duplicated(keys).any() or assignment.duplicated(keys).any():
        raise ValueError("Duplicate package versions need adjudication")
    if not set(df.label) == {0, 1} or df[keys].isna().any().any():
        raise ValueError("Invalid labels/identities")
    if "group_id" in df:
        df = df.rename(columns={"group_id": "source_group_id"})
    df = df.merge(assignment, on=keys, validate="one_to_one").copy()
    assert len(df) == 3330
    assert df.groupby("group_id")["split"].nunique().max() == 1
    timestamps = pd.to_datetime(df.t_p, utc=True, format="mixed", errors="raise")
    df["timestamp"] = timestamps
    # Union all supplied groups, publishers, package versions and conservative
    # leading-token/scope families before any new split is made.
    parents = list(range(len(df)))

    def root(i):
        while parents[i] != i:
            parents[i] = parents[parents[i]]
            i = parents[i]
        return i

    seen = {}
    rows = []
    for i, row in df.iterrows():
        ecosystem = {"npm": "npm", "pypi": "PyPI"}[row.ecosystem]
        name = normalize(ecosystem, row.package)
        keys = [
            ("source", row.group_id),
            ("package", ecosystem, name),
            ("family", family(ecosystem, name)),
        ]
        if pd.notna(row.maintainer) and str(row.maintainer).strip().lower() not in {
            "",
            "unknown",
            "none",
            "nan",
        }:
            keys.append(("publisher", ecosystem, str(row.maintainer)))
        for key in keys:
            if key in seen:
                parents[root(i)] = root(seen[key])
            seen[key] = i
        rows.append(
            {
                "id": hashlib.sha256(
                    (ecosystem + ":" + name + "@" + str(row.version)).encode()
                ).hexdigest()[:20],
                "ecosystem": ecosystem,
                "name": name,
                "label": int(row.label),
                "timestamp": row.timestamp.isoformat(),
                **{key: float(row[key]) for key in META},
            }
        )
    components = {}
    for i, row in enumerate(rows):
        components.setdefault(root(i), []).append(row["id"])
    group_names = {
        key: hashlib.sha256("\n".join(sorted(values)).encode()).hexdigest()[:20]
        for key, values in components.items()
    }
    for i, row in enumerate(rows):
        row["group"] = group_names[root(i)]
    if max(map(len, components.values())) > len(rows) * 0.8:
        raise ValueError("Connected cohort too large for independent grouping")
    groups = np.array([row["group"] for row in rows])
    train, test = next(
        GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=SEED).split(
            rows, groups=groups
        )
    )
    train_rel, validation = next(
        GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=SEED + 1).split(
            train, groups=groups[train]
        )
    )
    train, validation = train[train_rel], train[validation]
    cal_rel, val_rel = next(
        GroupShuffleSplit(n_splits=1, test_size=0.5, random_state=SEED + 2).split(
            validation, groups=groups[validation]
        )
    )
    indexes = {
        "train": train,
        "calibration": validation[cal_rel],
        "validation": validation[val_rel],
        "test": test,
    }
    for split, ids in indexes.items():
        assert {rows[i]["label"] for i in ids} == {0, 1}
        for i in ids:
            rows[i]["split"] = split
    assert sum(len(ids) for ids in indexes.values()) == len(rows)
    assert all(
        len({rows[i]["split"] for i in range(len(rows)) if rows[i]["group"] == group})
        == 1
        for group in set(groups)
    )
    audit = {
        "source_sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
        "raw_rows": len(df),
        "raw_columns": len(pd.read_csv(source, nrows=0).columns),
        "duplicate_versions": 0,
        "reported_malicious": int(df.label.sum()),
        "presumed_benign": int((df.label == 0).sum()),
        "source_groups": int(df.group_id.nunique()),
        "conservative_groups": len(components),
        "largest_group": max(map(len, components.values())),
        "supplied_split_family_overlaps": int(
            df.assign(family=[family(r["ecosystem"], r["name"]) for r in rows])
            .groupby("family")["split"]
            .nunique()
            .gt(1)
            .sum()
        ),
        "fresh_group_overlap": 0,
        "grouping": "Union supplied groups + ecosystem/canonical package + observed publisher + conservative prefix/scope family",
        "metadata_features": list(META),
        "metadata_missing_cells": int(df[list(META)].isna().sum().sum()),
        "splits": {
            split: {
                "rows": len(ids),
                "groups": len(set(groups[ids])),
                "classes": dict(Counter(str(rows[i]["label"]) for i in ids)),
                "ecosystems": dict(Counter(rows[i]["ecosystem"] for i in ids)),
            }
            for split, ids in indexes.items()
        },
        "license": "CC-BY-4.0 derived data; source license retained",
        "target": "Reported malicious versus presumed benign in this selected source cohort",
        "point_in_time": "Source claims publication-time reconstruction; independently reconstructing the historical metadata is unavailable",
        "temporal_primary": "Group-disjoint, not chronological; a purged temporal sensitivity study is evaluated separately",
    }
    write("reported/dataset_audit.json", audit)
    write(
        "reported/split_manifest.json",
        [
            {
                key: row[key]
                for key in ["id", "ecosystem", "group", "split", "label", "timestamp"]
            }
            for row in rows
        ],
    )
    return rows, indexes


def models():
    from lightgbm import LGBMClassifier
    from xgboost import XGBClassifier

    classifiers = {
        "Logistic Regression": LogisticRegression(
            C=1, max_iter=1200, class_weight="balanced", random_state=SEED
        ),
        "Random Forest": RandomForestClassifier(
            n_estimators=64,
            max_depth=8,
            min_samples_leaf=3,
            class_weight="balanced",
            n_jobs=1,
            random_state=SEED,
        ),
        "Extra Trees": ExtraTreesClassifier(
            n_estimators=64,
            max_depth=10,
            min_samples_leaf=3,
            class_weight="balanced",
            n_jobs=1,
            random_state=SEED,
        ),
        "Linear SVM": ScoreProbability(
            LinearSVC(
                C=1,
                dual=False,
                max_iter=3000,
                class_weight="balanced",
                random_state=SEED,
            )
        ),
        "XGBoost": XGBClassifier(
            n_estimators=64,
            max_depth=3,
            n_jobs=1,
            tree_method="hist",
            random_state=SEED,
        ),
        "LightGBM": LGBMClassifier(
            n_estimators=64,
            max_depth=4,
            num_leaves=15,
            verbosity=-1,
            n_jobs=1,
            random_state=SEED,
        ),
    }
    configs = []
    for name, classifier in classifiers.items():
        feature = Pipeline(
            [
                ("extract", EvidenceFeatures()),
                ("impute", SimpleImputer(strategy="median", keep_empty_features=True)),
                ("scale", StandardScaler()),
            ]
        )
        configs.append(
            (name, Pipeline([("features", feature), ("classifier", classifier)]))
        )
    for name, features in [
        (
            "Naming-only LR",
            Pipeline(
                [
                    ("extract", EvidenceFeatures(False)),
                    ("impute", SimpleImputer(keep_empty_features=True)),
                    ("scale", StandardScaler()),
                ]
            ),
        ),
        ("Character ngram LR", representation("text")),
    ]:
        configs.append(
            (
                name,
                Pipeline(
                    [
                        ("features", features),
                        ("classifier", clone(classifiers["Logistic Regression"])),
                    ]
                ),
            )
        )
    configs.append(
        (
            "Hybrid LR",
            Pipeline(
                [
                    (
                        "features",
                        FeatureUnion(
                            [
                                ("numeric", clone(configs[0][1]["features"])),
                                ("text", representation("text")),
                            ]
                        ),
                    ),
                    ("classifier", clone(classifiers["Logistic Regression"])),
                ]
            ),
        )
    )
    return configs


def metric(rows, probability, threshold=0.5):
    result = score(np.array([row["label"] for row in rows]), probability, threshold)
    result["balanced_accuracy"] = float(
        balanced_accuracy_score(
            [row["label"] for row in rows], probability >= threshold
        )
    )
    return result


def main():
    started = perf_counter()
    destination = ROOT / "models/phase9-reported-v1"
    if destination.exists():
        raise FileExistsError(
            "Do not overwrite or unnecessarily repeat this experiment"
        )
    rows, indexes = grouped_rows()
    subsets = {split: [rows[i] for i in ids] for split, ids in indexes.items()}
    t = subsets["train"]
    y = np.array([r["label"] for r in t])
    groups = np.array([r["group"] for r in t])
    folds = list(
        StratifiedGroupKFold(2, shuffle=True, random_state=SEED).split(t, y, groups)
    )
    write(
        "reported/cv_manifest.json",
        [
            {"fit": [t[i]["id"] for i in a], "validation": [t[i]["id"] for i in b]}
            for a, b in folds
        ],
    )
    destination.mkdir()
    outcomes, fitted = [], {}
    with threadpool_limits(limits=1):
        for name, model in models():
            if perf_counter() - started > 900:
                break
            scores = []
            for a, b in folds:
                assert not set(groups[a]) & set(groups[b])
                candidate = clone(model).fit([t[i] for i in a], y[a])
                scores.append(
                    float(
                        balanced_accuracy_score(
                            y[b],
                            candidate.predict_proba([t[i] for i in b])[:, 1] >= 0.5,
                        )
                    )
                )
            before = perf_counter()
            model.fit(t, y)
            fit_ms = (perf_counter() - before) * 1000
            joblib.dump(model, destination / (name.replace(" ", "-") + ".joblib"))
            fitted[name] = model
            outcomes.append(
                {
                    "algorithm": name,
                    "cv_BA": float(np.mean(scores)),
                    "cv_folds": scores,
                    "fit_ms": fit_ms,
                }
            )
            write(
                "reported/intermediate.json",
                {"completed": outcomes, "test_read": False},
            )
        selected = max(outcomes, key=lambda row: row["cv_BA"])["algorithm"]
        model = fitted[selected]
        cal, val = subsets["calibration"], subsets["validation"]
        calibrator = LogisticRegression(C=1, random_state=SEED).fit(
            logit(np.clip(model.predict_proba(cal)[:, 1], 1e-7, 1 - 1e-7)).reshape(
                -1, 1
            ),
            [r["label"] for r in cal],
        )
        raw = model.predict_proba(val)[:, 1]
        calibrated = calibrator.predict_proba(
            logit(np.clip(raw, 1e-7, 1 - 1e-7)).reshape(-1, 1)
        )[:, 1]
        use_calibration = brier_score_loss(
            [r["label"] for r in val], calibrated
        ) < brier_score_loss([r["label"] for r in val], raw)
        val_probability = calibrated if use_calibration else raw
        threshold = max(
            np.arange(0.3, 0.81, 0.02),
            key=lambda q: balanced_accuracy_score(
                [r["label"] for r in val], val_probability >= q
            ),
        )
        selection = {
            "algorithm": selected,
            "calibrated": bool(use_calibration),
            "threshold": float(threshold),
            "selected_by": "Training-only grouped CV BA; validation-only calibration and threshold",
            "test_consumed_for_selection": False,
        }
        write("reported/frozen_selection.json", selection)
        test = subsets["test"]
        for row in outcomes:
            before = perf_counter()
            probability = fitted[row["algorithm"]].predict_proba(test)[:, 1]
            row.update(
                test=metric(test, probability),
                inference_batch_ms=(perf_counter() - before) * 1000,
            )
        probability = model.predict_proba(test)[:, 1]
        if use_calibration:
            probability = calibrator.predict_proba(
                logit(np.clip(probability, 1e-7, 1 - 1e-7)).reshape(-1, 1)
            )[:, 1]
        evaluation = metric(test, probability, threshold)
        bins = np.minimum((probability * 10).astype(int), 9)
        evaluation["ECE_10_bins"] = float(
            sum(
                np.mean(bins == i)
                * abs(
                    np.mean(probability[bins == i])
                    - np.mean(np.array([r["label"] for r in test])[bins == i])
                )
                for i in range(10)
                if (bins == i).any()
            )
        )
        write(
            "reported/results.json",
            {
                "target": "Reported-malicious vs presumed-benign source cohort",
                "selection": selection,
                "models": outcomes,
                "selected_test": evaluation,
                "ecosystems": {
                    e: metric(
                        [r for r in test if r["ecosystem"] == e],
                        probability[np.array([r["ecosystem"] == e for r in test])],
                        threshold,
                    )
                    for e in ["npm", "PyPI"]
                },
                "new_models_trained": len(outcomes),
                "elapsed_seconds": perf_counter() - started,
                "promotion": False,
                "reason": "Different target from active naming model; source/temporal/external validation limits",
            },
        )
        write(
            "reported/test_predictions.json",
            [
                {
                    "id": row["id"],
                    "group": row["group"],
                    "label": row["label"],
                    "score": float(p),
                }
                for row, p in zip(test, probability, strict=True)
            ],
        )
        joblib.dump(
            {
                "model": model,
                "calibrator": calibrator if use_calibration else None,
                "threshold": float(threshold),
            },
            destination / "selected.joblib",
        )
        explain_and_plot(fitted, outcomes, t, test, probability, evaluation)
        temporal(rows, fitted[selected])
    print(
        json.dumps(
            {
                "trained": len(outcomes),
                "selected": selected,
                "test_BA": evaluation["balanced_accuracy"],
                "promoted": False,
            }
        )
    )


def explain_and_plot(fitted, outcomes, train, test, probability, evaluation):
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    from backend.app.ml.explain import shap

    selection = json.loads((OUT / "reported/frozen_selection.json").read_text())
    stored = joblib.load(ROOT / "models/phase9-reported-v1/selected.joblib")
    model, calibrator = stored["model"], stored["calibrator"]
    def sampled_groups(rows, limit):
        selected, groups = [], set()
        for row in sorted(rows, key=lambda r: r["id"]):
            if row["group"] not in groups:
                groups.add(row["group"])
                selected.append(row)
                if len(selected) == limit:
                    break
        return selected
    backgrounds = sampled_groups(train, 16)
    samples = sampled_groups(test, 24)
    background = model[:-1].transform(backgrounds)
    matrix = model[:-1].transform(samples)

    def complete_function(X):
        p = model[-1].predict_proba(X)[:, 1]
        return (
            calibrator.predict_proba(logit(np.clip(p, 1e-7, 1 - 1e-7)).reshape(-1, 1))[
                :, 1
            ]
            if calibrator is not None
            else p
        )

    # Model-agnostic SHAP explains the complete calibrated probability function,
    # including its clipping link. No linear approximation of calibration.
    explainer = shap.Explainer(
        complete_function,
        shap.maskers.Independent(background, max_samples=16),
        algorithm="permutation",
        seed=SEED,
    )
    started = perf_counter()
    values = explainer(matrix, max_evals=2 * (2 * matrix.shape[1] + 1))
    contributions = np.asarray(values.values)
    base = np.asarray(values.base_values)
    output = complete_function(matrix)
    residual = float(np.max(np.abs(base + contributions.sum(axis=1) - output)))
    assert residual < 1e-5
    names = [*ADVANCED_FEATURES, *META]
    write(
        "reported/shap.json",
        {
            "explained_model": selection["algorithm"],
            "method": "Genuine permutation SHAP of complete calibrated probability function; 16 training backgrounds, two permutations per row",
            "rows": len(matrix),
            "elapsed_ms": (perf_counter() - started) * 1000,
            "features": len(names),
            "feature_names": names,
            "sample_method": "SHA-priority distinct groups: 16 training backgrounds and 24 test groups; not population-weighted global importance",
            "sample_ids": [row["id"] for row in samples],
            "sample_contributions": contributions.tolist(),
            "sample_feature_values": matrix.tolist(),
            "max_additivity_error": residual,
            "mean_abs_shap": np.abs(contributions).mean(axis=0).tolist(),
            "local": {
                "base": float(base[0]),
                "output": float(output[0]),
                "values": contributions[0].tolist(),
                "feature_values": matrix[0].tolist(),
            },
            "limitation": "Finite permutation approximation; explains dataset report membership, not intent or application safety",
        },
    )
    folder = OUT / "figures"
    fig, ax = plt.subplots(figsize=(9, 5))
    ax.barh(
        [r["algorithm"] for r in outcomes],
        [r["test"]["balanced_accuracy"] for r in outcomes],
    )
    ax.set(
        xlim=(0, 1),
        xlabel="Test balanced accuracy",
        title="New report-membership experiment: group-disjoint test",
    )
    fig.tight_layout()
    fig.savefig(folder / "reported-model-comparison.png", dpi=140)
    plt.close(fig)
    order = np.argsort(np.abs(contributions).mean(axis=0))[-12:]
    fig, ax = plt.subplots(figsize=(9, 5))
    ax.barh([names[i] for i in order], np.abs(contributions).mean(axis=0)[order])
    ax.set(
        xlabel="Mean absolute probability contribution",
        title="Actual selected-model SHAP; 24 held-out source-cohort rows",
    )
    fig.tight_layout()
    fig.savefig(folder / "reported-shap-global.png", dpi=140)
    plt.close(fig)
    from sklearn.metrics import (
        ConfusionMatrixDisplay,
        PrecisionRecallDisplay,
        RocCurveDisplay,
    )

    truth = [r["label"] for r in test]
    fig, axes = plt.subplots(1, 3, figsize=(13, 4))
    ConfusionMatrixDisplay(np.array(evaluation["confusion_matrix"])).plot(
        ax=axes[0], colorbar=False
    )
    RocCurveDisplay.from_predictions(truth, probability, ax=axes[1])
    PrecisionRecallDisplay.from_predictions(truth, probability, ax=axes[2])
    fig.tight_layout()
    fig.savefig(folder / "reported-evaluation.png", dpi=140)
    plt.close(fig)


def temporal(rows, configured_model):
    # A separate sensitivity model is cloned/refit; the selected primary model
    # has seen later rows and must never be evaluated as a time-held-out fit.
    dates = {
        e: sorted(r["timestamp"] for r in rows if r["ecosystem"] == e)
        for e in ["npm", "PyPI"]
    }
    cuts = {e: values[int(0.75 * len(values))] for e, values in dates.items()}
    by_group = {}
    for row in rows:
        by_group.setdefault(row["group"], []).append(row)
    train, test, purged = [], [], 0
    for members in by_group.values():
        if all(r["timestamp"] < cuts[r["ecosystem"]] for r in members):
            train.extend(members)
        elif all(r["timestamp"] >= cuts[r["ecosystem"]] for r in members):
            test.extend(members)
        else:
            purged += len(members)
    proof = {
        "cuts": cuts,
        "train_rows": len(train),
        "test_rows": len(test),
        "purged_straddling_rows": purged,
        "selection": "Primary model configuration reused; no temporal hyperparameter selection",
        "scope": "Within-ecosystem calendar cuts; not a single global chronological split",
    }
    if (
        len(train) < 40
        or len(test) < 40
        or {r["label"] for r in test} != {0, 1}
        or {r["label"] for r in train} != {0, 1}
    ):
        proof["status"] = "blocked: insufficient surviving classes/rows"
    else:
        model = clone(configured_model).fit(train, [r["label"] for r in train])
        proof.update(
            status="completed", metrics=metric(test, model.predict_proba(test)[:, 1])
        )
        joblib.dump(
            model, ROOT / "models/phase9-reported-v1/temporal-sensitivity.joblib"
        )
    write("reported/temporal_sensitivity.json", proof)


if __name__ == "__main__":
    # Ensure custom transformers are serialized with their importable module.
    from backend.researchlab.phase9.reported import main as run

    run()
