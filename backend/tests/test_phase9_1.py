"""Focused label, leakage, frozen-artifact and explanation checks."""

import hashlib
import json

import numpy as np
import pandas as pd

from backend.app.config import ROOT
from backend.researchlab.phase9_1.checkpoint import preservation
from backend.researchlab.phase9_1.experiment import STATIC, grouped

OUT = ROOT / "research/phase9_1"


def test_all_phase9_source_and_frozen_artifacts_are_byte_identical():
    assert len(preservation()) >= 25


def test_train_holdout_and_cv_groups_do_not_overlap():
    manifest = json.loads((OUT / "split_manifest.json").read_text())
    train, test = manifest["training"], manifest["eligible_holdout"]
    assert not {r["group"] for r in train} & {r["group"] for r in test}
    assert not {r["name"] for r in train} & {r["name"] for r in test}
    by_name = {r["name"]: r for r in train}
    for fold in json.loads((OUT / "cv_manifest.json").read_text()):
        fit = {by_name[name]["group"] for name in fold["fit_names"]}
        val = {by_name[name]["group"] for name in fold["validation_names"]}
        assert not fit & val


def test_template_and_family_grouping_are_conservative():
    base = {"name": "alpha", "family": "PyPI:alpha", **dict.fromkeys(STATIC, 0.0)}
    other = {**base, "name": "beta", "family": "PyPI:beta"}
    train, test = grouped([base], [other], {})
    assert train[0]["group"] == test[0]["group"]


def test_predictors_exclude_encoded_labels_future_metadata_and_identity():
    assert not set(STATIC) & {
        "label",
        "label_encoded",
        "package_name",
        "group_id",
        "source",
        "date",
    }
    assert not any(name.startswith("cur_") for name in STATIC)
    assert len(STATIC) == 30


def test_fresh_holdout_support_and_no_post_test_tuning():
    gate = json.loads((OUT / "holdout_gate.json").read_text())
    assert gate["passed"] and gate["eligible_holdout_rows"] == 201
    selection = json.loads((OUT / "frozen_selection.json").read_text())
    assert (
        selection["holdout_used_for_selection"] is False
        and selection["threshold"] == 0.5
    )
    assert (
        selection["selected"]
        == max(selection["cv"], key=lambda r: r["mean_BA"])["model"]
    )


def test_selected_preview_shap_is_actual_additive_and_repeatable():
    value = json.loads((OUT / "shap.json").read_text())
    assert value["passed"] and value["max_additivity_residual"] < 1e-5
    assert value["repeat_contribution_delta"] == 0
    row = value["local"]
    assert abs(row["base"] + sum(row["contributions"]) - row["output"]) < 1e-5


def test_class_audit_matches_original_source():
    value = json.loads((OUT / "diagnosis.json").read_text())
    row = next(
        r
        for r in value["class_counts"]
        if r["ecosystem"] == "PyPI" and r["split"] == "train" and r["label"] == 1
    )
    assert row["rows"] == 9 and value["pypi_positive_groups"]["train"] == 6
    raw = pd.read_csv(ROOT / "datasets/phase9/DATA/dataset_versions_point_in_time.csv")
    assert np.sum((raw.ecosystem == "pypi") & (raw.label == 1)) == 79


def test_corroboration_does_not_relabel_unmatched_packages_or_activate_models():
    corroboration = json.loads((OUT / "label_corroboration.json").read_text())
    assert corroboration["positive_rows"] == 31
    assert corroboration["corroborated"] == sum(
        bool(r.get("malicious_report_ids")) for r in corroboration["records"]
    )
    assert json.loads((OUT / "results.json").read_text())["activation"] is False
    assert json.loads((OUT / "npm_results.json").read_text())["activation"] is False


def test_new_preview_models_and_input_metadata_match_sha_manifest():
    for record in json.loads((OUT / "artifact_manifest.json").read_text())["files"]:
        assert (
            hashlib.sha256((ROOT / record["path"]).read_bytes()).hexdigest()
            == record["sha256"]
        )
