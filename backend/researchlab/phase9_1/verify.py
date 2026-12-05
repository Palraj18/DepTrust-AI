"""One fixed npm comparison, genuine preview SHAP and independent label checks."""

import asyncio
import hashlib
import json

import httpx
import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from threadpoolctl import threadpool_limits

from backend.app.config import ROOT
from backend.app.ml.explain import shap
from backend.app.ml.features import family
from backend.researchlab.phase9.reported import EvidenceFeatures

from .experiment import OUT, RAW, STATIC, evaluate, normalize_frame, phase9_rows, write


def npm():
    if (OUT / "npm_results.json").exists():
        return
    old = phase9_rows()
    training = [r for r in old if r["ecosystem"] == "npm" and r["split"] == "train"]
    prior_families = {family(r["ecosystem"], r["name"]) for r in old}
    fresh = normalize_frame(
        pd.read_csv(RAW / "npm_cross_ecosystem_test.csv"), "npm", "npm_cleaning"
    )
    holdout = [r for r in fresh if r["family"] not in prior_families]
    support = {
        str(label): len({r["family"] for r in holdout if r["label"] == label})
        for label in [0, 1]
    }
    proof = {
        "raw_holdout_rows": 600,
        "clean_rows": len(fresh),
        "eligible_holdout_rows": len(holdout),
        "groups_by_label": support,
        "threshold": 0.5,
        "calibration": "None; configuration fixed before scoring, no holdout tuning",
        "limitations": [
            "No publisher or reliable publication-time contract in the new holdout",
            "Source-cohort labels, not verified-safe packages",
            "Not comparable to Phase9 metadata LR without inventing missing features",
        ],
    }
    if len(holdout) < 40 or min(support.values()) < 5:
        proof["status"] = "blocked_by_independent_support"
        write("npm_results.json", proof)
        return
    model = Pipeline(
        [
            ("features", EvidenceFeatures(False)),
            ("scale", StandardScaler()),
            (
                "classifier",
                LogisticRegression(
                    C=1, class_weight="balanced", max_iter=1000, random_state=9101
                ),
            ),
        ]
    )
    model.fit(training, [r["label"] for r in training])
    baseline = joblib.load(ROOT / "models/phase9-reported-v1/Naming-only-LR.joblib")
    truth = [r["label"] for r in holdout]
    proof.update(
        status="research_preview_only",
        baseline_phase9_naming_LR=evaluate(
            truth, baseline.predict_proba(holdout)[:, 1]
        ),
        separate_npm_LR=evaluate(truth, model.predict_proba(holdout)[:, 1]),
        training_rows=len(training),
        activation=False,
    )
    joblib.dump(model, ROOT / "models/phase9_1-preview/npm-naming-LR.joblib")
    write("npm_results.json", proof)


def explain():
    if (OUT / "shap.json").exists():
        return
    selection = json.loads((OUT / "frozen_selection.json").read_text())
    model = joblib.load(
        ROOT
        / "models/phase9_1-preview"
        / (selection["selected"].replace(" ", "-") + ".joblib")
    )
    manifest = json.loads((OUT / "split_manifest.json").read_text())
    frame = pd.concat(
        [
            pd.read_csv(RAW / "final_integrated_dataset_full_features.csv"),
            pd.read_csv(RAW / "holdout_malicious_ast.csv"),
            pd.read_csv(RAW / "holdout_benign_ast.csv"),
        ],
        ignore_index=True,
    )
    # Identity normalization/dedup is exactly the same as the selection pipeline.
    rows = normalize_frame(frame, "PyPI", "shap_cleaning")
    lookup = {r["name"]: r for r in rows}

    def sample(items, count):
        selected, seen = [], set()
        for row in sorted(
            items, key=lambda r: hashlib.sha256(r["name"].encode()).hexdigest()
        ):
            if row["group"] not in seen:
                seen.add(row["group"])
                selected.append(lookup[row["name"]])
                if len(selected) == count:
                    break
        return selected

    background = sample(manifest["training"], 24)
    holdout = sample(manifest["eligible_holdout"], 24)
    if selection["selected"].startswith("Static"):
        b = model[:-1].transform(
            np.array([[r[key] for key in STATIC] for r in background])
        )
        x = model[:-1].transform(
            np.array([[r[key] for key in STATIC] for r in holdout])
        )
        names = np.array(STATIC)[model["constant"].get_support()].tolist()
        explainer = shap.TreeExplainer(
            model[-1],
            data=b,
            model_output="probability",
            feature_perturbation="interventional",
        )
        result = explainer(x, check_additivity=False)
        values = np.asarray(result.values)[:, :, 1]
        base = np.asarray(result.base_values)[:, 1]
        output = model[-1].predict_proba(x)[:, 1]
        repeat = explainer(x[:2], check_additivity=False)
        repeat_delta = float(np.max(np.abs(repeat.values[:, :, 1] - values[:2])))
        method = "Genuine interventional TreeExplainer of selected static Extra Trees probability; 24 distinct training-background groups"
    else:
        b = model[:-1].transform(background)
        x = model[:-1].transform(holdout)
        explainer = shap.LinearExplainer(model[-1], b)
        result = explainer(x)
        values = result.values
        base = np.asarray(result.base_values)
        output = model[-1].decision_function(x)
        names = model["features"].get_feature_names_out().tolist()
        repeat_delta = float(np.max(np.abs(explainer(x[:2]).values - values[:2])))
        method = "Genuine LinearExplainer of selected naming LR margin; uncalibrated log-odds, not probability"
    residual = float(np.max(np.abs(base + values.sum(axis=1) - output)))
    write(
        "shap.json",
        {
            "selected": selection["selected"],
            "method": method,
            "rows": len(holdout),
            "features": len(names),
            "max_additivity_residual": residual,
            "repeat_contribution_delta": repeat_delta,
            "passed": residual < 1e-5 and repeat_delta < 1e-10,
            "feature_names": names,
            "mean_abs": np.abs(values).mean(axis=0).tolist(),
            "local": {
                "base": float(base[0]),
                "output": float(output[0]),
                "contributions": values[0].tolist(),
            },
            "limitations": "Explains provider-cohort model behavior; no intent/safety conclusion, no independent scan integration",
        },
    )
    assert residual < 1e-5 and repeat_delta < 1e-10, (
        "Reject candidate explanation; do not adjust contributions"
    )
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    order = np.argsort(np.abs(values).mean(axis=0))[-12:]
    fig, ax = plt.subplots(figsize=(8, 5))
    ax.barh([names[i] for i in order], np.abs(values).mean(axis=0)[order])
    ax.set(
        xlabel="Mean absolute probability contribution",
        title="Actual PyPI preview SHAP; distinct-group sample",
    )
    fig.tight_layout()
    fig.savefig(OUT / "shap-global.png", dpi=130)
    plt.close(fig)


async def corroborate():
    if (OUT / "label_corroboration.json").exists():
        return
    manifest = json.loads((OUT / "split_manifest.json").read_text())
    names = [r["name"] for r in manifest["eligible_holdout"] if r["label"] == 1]
    semaphore = asyncio.Semaphore(2)
    async with httpx.AsyncClient(timeout=5, trust_env=False) as client:

        async def check(name):
            async with semaphore:
                try:
                    response = await client.post(
                        "https://api.osv.dev/v1/query",
                        json={"package": {"ecosystem": "PyPI", "name": name}},
                    )
                    response.raise_for_status()
                    ids = sorted(
                        {
                            v["id"]
                            for v in response.json().get("vulns", [])
                            if v.get("id", "").startswith("MAL-")
                            and not v.get("withdrawn")
                        }
                    )
                    return {
                        "name": name,
                        "malicious_report_ids": ids,
                        "status": "corroborated_package_report"
                        if ids
                        else "no_matching_report_returned",
                    }
                except (httpx.HTTPError, ValueError):
                    return {"name": name, "status": "unavailable"}

        records = await asyncio.gather(*[check(name) for name in names])
    write(
        "label_corroboration.json",
        {
            "endpoint": "https://api.osv.dev/v1/query",
            "positive_rows": len(names),
            "corroborated": sum(bool(r.get("malicious_report_ids")) for r in records),
            "records": records,
            "scope": "Package-level independent MAL report match only; absent reports do not refute labels. Exact artifact/version and benign labels are not independently adjudicated. No labels or metric cohorts changed after scoring.",
        },
    )


if __name__ == "__main__":
    with threadpool_limits(limits=1):
        npm()
        explain()
    asyncio.run(corroborate())
    print("Fresh npm comparison, candidate SHAP and independent report checks complete")
