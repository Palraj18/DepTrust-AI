"""Bounded research only: never tune against the consumed Phase 9 test set."""

import hashlib
import json
from collections import Counter
from time import perf_counter

import httpx
import joblib
import numpy as np
import pandas as pd
from sklearn.base import clone
from sklearn.ensemble import ExtraTreesClassifier
from sklearn.feature_selection import VarianceThreshold
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits

from backend.app.config import ROOT
from backend.app.ml.features import family, normalize
from backend.researchlab.phase6.train import score
from backend.researchlab.phase9.reported import EvidenceFeatures

OUT = ROOT / "research/phase9_1"
RAW = ROOT / "datasets/phase9_1"
STATIC = [
    "has_setup_py",
    "num_files",
    "total_size_bytes",
    "has_eval",
    "has_exec",
    "has_base64_decode",
    "has_subprocess",
    "has_os_system",
    "has_socket",
    "has_requests_call",
    "has_urllib_request",
    "has_env_access",
    "has_setup_cmdclass_override",
    "has_hex_or_b64_blob",
    "has_getattr_dynamic",
    "has_ctypes",
    "has_marshal_pickle",
    "num_non_py_executable_like",
    "py_code_entropy",
    "py_code_length",
    "num_py_files",
    "ast_parse_success",
    "ast_num_dangerous_builtin_calls",
    "ast_num_getattr_obfuscation",
    "ast_num_dynamic_calls",
    "ast_num_imports",
    "ast_num_high_entropy_strings",
    "ast_max_string_entropy",
    "ast_num_functions",
    "ast_max_nesting_depth",
]


def write(name, data):
    (OUT / name).write_text(
        json.dumps(data, indent=2, ensure_ascii=True), encoding="utf-8"
    )


def acquire_holdouts():
    inventory = json.loads((OUT / "rahat239.json").read_text())
    proof = json.loads((OUT / "acquisition.json").read_text())
    with httpx.Client(timeout=20, trust_env=False) as client:
        for filename in [
            "holdout_malicious_ast.csv",
            "holdout_benign_ast.csv",
            "npm_cross_ecosystem_test.csv",
        ]:
            path = RAW / filename
            url = f"https://raw.githubusercontent.com/{inventory['repository']}/{inventory['revision']}/data/{filename}"
            if not path.exists():
                with client.stream("GET", url) as response:
                    response.raise_for_status()
                    body = bytearray()
                    for part in response.iter_bytes(8192):
                        body.extend(part)
                        if len(body) > 2_000_000:
                            raise ValueError("Bounded numeric/text metadata only")
                path.write_bytes(body)
            record = {
                "path": str(path.relative_to(ROOT)),
                "url": url,
                "bytes": path.stat().st_size,
                "sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
                "license": "Repository root MIT; no separate processed-data license found",
            }
            if not any(
                row["path"].replace("\\", "/").endswith(filename) for row in proof
            ):
                proof.append(record)
    write("acquisition.json", proof)


def phase9_rows():
    # Read, never regenerate or overwrite, the Phase 9 manifests/artifacts.
    frame = pd.read_csv(
        ROOT / "datasets/phase9/DATA/dataset_versions_point_in_time.csv"
    )
    manifest = {
        r["id"]: r
        for r in json.loads(
            (ROOT / "research/phase9/reported/split_manifest.json").read_text()
        )
    }
    output = []
    for _, row in frame.iterrows():
        ecosystem = {"npm": "npm", "pypi": "PyPI"}[row.ecosystem]
        name = normalize(ecosystem, row.package)
        identity = hashlib.sha256(
            (ecosystem + ":" + name + "@" + str(row.version)).encode()
        ).hexdigest()[:20]
        output.append(
            {
                **manifest[identity],
                "ecosystem": ecosystem,
                "name": name,
                "label": int(row.label),
            }
        )
    return output


def diagnose():
    frame = pd.read_csv(
        ROOT / "datasets/phase9/DATA/dataset_versions_point_in_time.csv"
    )
    from backend.researchlab.phase9.reported import META

    rows = phase9_rows()
    counts = Counter((r["ecosystem"], r["split"], r["label"]) for r in rows)
    features = {}
    for ecosystem in ["pypi", "npm"]:
        selected = frame[frame.ecosystem == ecosystem]
        features[ecosystem] = {
            key: {
                "nonzero_fraction": float((selected[key] != 0).mean()),
                "distinct_values": int(selected[key].nunique()),
                "median_by_label": {
                    str(int(label)): float(group[key].median())
                    for label, group in selected.groupby("label")
                },
            }
            for key in META
        }
    result = {
        "class_counts": [
            {"ecosystem": e, "split": s, "label": label, "rows": n}
            for (e, s, label), n in sorted(counts.items())
        ],
        "pypi_positive_groups": {
            split: len(
                {
                    r["group"]
                    for r in rows
                    if r["ecosystem"] == "PyPI"
                    and r["label"] == 1
                    and r["split"] == split
                }
            )
            for split in ["train", "calibration", "validation", "test"]
        },
        "features": features,
        "phase9_test": "Consumed in Phase 9; no new predictions, thresholds or model selection use it",
        "root_causes": [
            "Only nine PyPI positives in six training groups; 52 positives concentrated in two calibration groups",
            "Training prior is 1540/1800 positive for npm versus 9/253 for PyPI",
            "Pooled weighting cannot create independent positive PyPI examples",
            "Publication-time metadata uses different ecosystem structures and source reconstruction",
            "Presumed-benign, removed-malware survivor selection and source-specific features limit transport",
            "Pooled calibration does not establish ecosystem calibration",
        ],
    }
    write("diagnosis.json", result)
    return rows


def normalize_frame(frame, ecosystem, audit_name="cleaning"):
    frame = frame.copy()
    if "package_name" not in frame:
        raise ValueError("No identity provenance; cannot exclude overlap")
    label_map = {"malicious": 1, "benign": 0, "1": 1, "0": 0, "1.0": 1, "0.0": 0}
    label_column = "label" if "label" in frame else "label_encoded"
    output, invalid = [], []
    for _, item in frame.iterrows():
        try:
            name = normalize(ecosystem, str(item.package_name))
        except ValueError:
            invalid.append(str(item.package_name))
            continue
        label = label_map.get(str(item[label_column]).lower())
        if label is None:
            raise ValueError("Unrecognized source label")
        output.append(
            {
                "ecosystem": ecosystem,
                "name": name,
                "label": label,
                "family": family(ecosystem, name),
                **{
                    key: float(item[key])
                    for key in STATIC
                    if key in frame and pd.notna(item[key])
                },
            }
        )
    by_name = {}
    for row in output:
        by_name.setdefault(row["name"], []).append(row)
    conflicts = [
        name for name, items in by_name.items() if len({r["label"] for r in items}) > 1
    ]
    output = [items[0] for name, items in by_name.items() if name not in conflicts]
    write(
        audit_name + ".json",
        {
            "raw": len(frame),
            "invalid_identities": invalid,
            "conflicting_label_names_excluded": conflicts,
            "canonical_rows": len(output),
            "duplicates_removed": sum(len(v) - 1 for v in by_name.values()),
        },
    )
    return output


def grouped(train, holdout, typo_map):
    rows = train + holdout
    parent = list(range(len(rows)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    seen = {}
    for i, row in enumerate(rows):
        keys = [("name", row["name"]), ("family", row["family"])]
        typo = typo_map.get(row["name"])
        if typo and typo not in {"other", "n/a_benign", "unknown", "nan"}:
            keys.append(("typo", typo))
        if all(key in row for key in STATIC):
            profile = []
            for key in STATIC:
                value = row[key]
                if key.startswith("has_") or key == "ast_parse_success":
                    profile.append(value)
                elif "entropy" in key:
                    profile.append(round(value, 1))
                else:
                    profile.append(int(np.floor(np.log2(max(0, value) + 1))))
            keys.append(("conservative_static_template", *profile))
        for key in keys:
            if key in seen:
                parent[find(i)] = find(seen[key])
            seen[key] = i
    components = {}
    for i, row in enumerate(rows):
        components.setdefault(find(i), []).append(row["name"])
    ids = {
        key: hashlib.sha256("\n".join(sorted(set(names))).encode()).hexdigest()[:16]
        for key, names in components.items()
    }
    for i, row in enumerate(rows):
        row["group"] = ids[find(i)]
    return rows[: len(train)], rows[len(train) :]


def evaluate(truth, probability):
    result = score(np.asarray(truth), probability, 0.5)
    result["balanced_accuracy"] = float(
        balanced_accuracy_score(truth, probability >= 0.5)
    )
    return {
        key: value for key, value in result.items() if key != "precision_recall_curve"
    }


def main():
    if (OUT / "results.json").exists():
        raise FileExistsError("Preserve the completed one-time holdout evaluation")
    started = perf_counter()
    old = diagnose()
    acquire_holdouts()
    train = normalize_frame(
        pd.read_csv(RAW / "final_integrated_dataset_full_features.csv"),
        "PyPI",
        "training_cleaning",
    )
    holdout = normalize_frame(
        pd.concat(
            [
                pd.read_csv(RAW / "holdout_malicious_ast.csv"),
                pd.read_csv(RAW / "holdout_benign_ast.csv"),
            ],
            ignore_index=True,
        ),
        "PyPI",
        "holdout_cleaning",
    )
    typo = pd.read_csv(RAW / "package_groups_for_split.csv")
    typo_map = {}
    for _, row in typo.iterrows():
        try:
            typo_map[normalize("PyPI", str(row.package_name))] = str(
                row.typosquat_family
            )
        except ValueError:
            continue
    train, holdout = grouped(train, holdout, typo_map)
    fit_groups = {r["group"] for r in train}
    prior_families = {family(r["ecosystem"], r["name"]) for r in old}
    eligible_holdout = [
        r
        for r in holdout
        if r["group"] not in fit_groups and r["family"] not in prior_families
    ]
    support = {
        str(label): len({r["group"] for r in eligible_holdout if r["label"] == label})
        for label in [0, 1]
    }
    gate = {
        "raw_training_rows": len(train),
        "training_groups": len({r["group"] for r in train}),
        "raw_holdout_rows": len(holdout),
        "eligible_holdout_rows": len(eligible_holdout),
        "removed_train_template_family_or_prior_phase9_overlap": len(holdout)
        - len(eligible_holdout),
        "eligible_groups_by_label": support,
        "required": "At least 40 rows and five groups per class",
        "near_duplicate_policy": "Conservative union by fixed coarse static profiles; residual semantic campaign dependence remains possible",
        "timestamp_contract": "No matched package-version publication/label timestamps in provided static holdout; temporal validation unavailable",
        "label_scope": "Provider-labelled malicious and presumed benign; independent corroboration claimed for 172/200 positives, not independently re-adjudicated here",
    }
    gate["passed"] = len(eligible_holdout) >= 40 and min(support.values()) >= 5
    write("holdout_gate.json", gate)
    write(
        "split_manifest.json",
        {
            "training": [
                {"name": r["name"], "group": r["group"], "label": r["label"]}
                for r in train
            ],
            "eligible_holdout": [
                {"name": r["name"], "group": r["group"], "label": r["label"]}
                for r in eligible_holdout
            ],
        },
    )
    if not gate["passed"]:
        write(
            "results.json",
            {
                "status": "blocked_by_independent_holdout_support",
                "new_models_trained": 0,
                "reason": gate,
                "activation": False,
            },
        )
        print(
            json.dumps(
                {
                    "status": "blocked_by_holdout",
                    "rows": len(eligible_holdout),
                    "groups": support,
                }
            )
        )
        return
    # All model selection sees only the new source training rows.
    y = np.array([r["label"] for r in train])
    groups = np.array([r["group"] for r in train])
    folds = list(
        StratifiedGroupKFold(3, shuffle=True, random_state=9101).split(train, y, groups)
    )
    write(
        "cv_manifest.json",
        [
            {
                "fit_names": [train[i]["name"] for i in a],
                "validation_names": [train[i]["name"] for i in b],
            }
            for a, b in folds
        ],
    )
    configs = [
        (
            f"Naming LR C={c}",
            Pipeline(
                [
                    ("features", EvidenceFeatures(False)),
                    ("scale", StandardScaler()),
                    (
                        "classifier",
                        LogisticRegression(
                            C=c,
                            class_weight="balanced",
                            max_iter=1000,
                            random_state=9101,
                        ),
                    ),
                ]
            ),
            train,
        )
        for c in [0.3, 1.0]
    ]
    static_train = np.array([[r[key] for key in STATIC] for r in train])
    configs.append(
        (
            "Static Extra Trees",
            Pipeline(
                [
                    ("impute", SimpleImputer()),
                    ("constant", VarianceThreshold()),
                    (
                        "classifier",
                        ExtraTreesClassifier(
                            n_estimators=64,
                            max_depth=6,
                            min_samples_leaf=3,
                            class_weight="balanced",
                            n_jobs=1,
                            random_state=9101,
                        ),
                    ),
                ]
            ),
            static_train,
        )
    )
    directory = ROOT / "models/phase9_1-preview"
    directory.mkdir(exist_ok=False)
    fitted, cv = {}, []
    with threadpool_limits(limits=1):
        for name, model, data in configs:
            values = []
            for a, b in folds:
                assert not set(groups[a]) & set(groups[b])
                fit = data[a] if isinstance(data, np.ndarray) else [data[i] for i in a]
                val = data[b] if isinstance(data, np.ndarray) else [data[i] for i in b]
                m = clone(model).fit(fit, y[a])
                values.append(
                    float(
                        balanced_accuracy_score(y[b], m.predict_proba(val)[:, 1] >= 0.5)
                    )
                )
            model.fit(data, y)
            fitted[name] = model
            joblib.dump(model, directory / (name.replace(" ", "-") + ".joblib"))
            cv.append(
                {"model": name, "fold_BA": values, "mean_BA": float(np.mean(values))}
            )
            write("intermediate.json", {"cv": cv, "holdout_scored": False})
        selected = max(cv, key=lambda r: r["mean_BA"])["model"]
        write(
            "frozen_selection.json",
            {
                "selected": selected,
                "cv": cv,
                "threshold": 0.5,
                "calibration": "Not fitted; three-fold grouped CV selection only, no independent calibration subset preallocated",
                "holdout_used_for_selection": False,
            },
        )
        truth = [r["label"] for r in eligible_holdout]
        frozen = joblib.load(ROOT / "models/phase9-reported-v1/Naming-only-LR.joblib")
        baseline = evaluate(truth, frozen.predict_proba(eligible_holdout)[:, 1])
        comparison = []
        for name, model, _ in configs:
            values = (
                np.array([[r[key] for key in STATIC] for r in eligible_holdout])
                if name.startswith("Static")
                else eligible_holdout
            )
            comparison.append(
                {
                    "model": name,
                    "metrics": evaluate(
                        truth, fitted[name].predict_proba(values)[:, 1]
                    ),
                }
            )
    write(
        "results.json",
        {
            "status": "research_preview_only",
            "target": "Source-cohort malicious-label membership vs presumed benign",
            "ecosystem": "PyPI",
            "selected": selected,
            "baseline_phase9_naming_LR": baseline,
            "candidates": comparison,
            "new_models_trained": 3,
            "elapsed_seconds": perf_counter() - started,
            "activation": False,
            "limitations": [
                "Provider static features lack compatible publication-time contract for Phase9 metadata LR",
                "Remaining source and semantic-template bias",
                "No verified safe labels or full independent label adjudication",
                "No scan-time static-feature extraction integration",
            ],
        },
    )
    print(
        json.dumps({"selected": selected, "holdout": len(truth), "activation": False})
    )


if __name__ == "__main__":
    main()
