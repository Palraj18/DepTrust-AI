"""Focused phase9 leakage gates, source integrity and aggregate integration."""

import hashlib
import json

import numpy as np
import pytest

from backend.app.config import ROOT
from backend.researchlab.phase9.acquire import bounded, central_directory
from backend.researchlab.phase9.prepare import clean, validate_splits
from backend.researchlab.phase9.reported import META, EvidenceFeatures
from backend.researchlab.phase9.train import eligible


def test_external_cleaning_never_fabricates_binary_labels():
    entries = [
        {"ecosystem": "pypi", "package_name": name, "source": "observed"}
        for name in ["a_b", "a-b", "os", "bad/name"]
    ]
    entries += [{"ecosystem": "npm", "package_name": "research", "source": "research"}]
    rows, reasons = clean(entries)
    assert len(rows) == 1 and rows[0]["label"] is None
    assert rows[0]["name"] == "a-b"
    assert reasons == {
        "normalized_duplicate": 1,
        "stdlib_reference_not_distribution": 1,
        "invalid_identity": 1,
        "research_or_pattern_not_observed": 1,
    }
    with pytest.raises(TypeError, match="ground truth"):
        eligible(rows)


@pytest.mark.parametrize("change", ["family", "parent", "duplicate"])
def test_split_guard_rejects_dependence(change):
    rows = [
        {
            "ecosystem": "npm",
            "name": "alpha",
            "parent": "alpha",
            "family": "a",
            "label": 0,
            "split": "train",
        },
        {
            "ecosystem": "npm",
            "name": "betta",
            "parent": "beta",
            "family": "b",
            "label": 1,
            "split": "test",
        },
    ]
    if change == "family":
        rows[1]["family"] = "a"
    elif change == "parent":
        rows[1]["parent"] = "alpha"
    else:
        rows[1]["name"] = "alpha"
    with pytest.raises(ValueError):
        validate_splits(rows)


def test_fresh_reported_groups_and_cv_are_disjoint():
    rows = json.loads(
        (ROOT / "research/phase9/reported/split_manifest.json").read_text()
    )
    assert len(rows) == 3330 and len({r["id"] for r in rows}) == 3330
    groups = {}
    for row in rows:
        groups.setdefault(row["group"], set()).add(row["split"])
    assert all(len(splits) == 1 for splits in groups.values())
    by_id = {r["id"]: r for r in rows}
    for fold in json.loads(
        (ROOT / "research/phase9/reported/cv_manifest.json").read_text()
    ):
        assert not {by_id[i]["group"] for i in fold["fit"]} & {
            by_id[i]["group"] for i in fold["validation"]
        }
        assert all(
            by_id[i]["split"] == "train" for i in fold["fit"] + fold["validation"]
        )


def test_metadata_allowlist_ignores_label_identity_and_future_fields():
    base = {"ecosystem": "npm", "name": "alpha-name", **dict.fromkeys(META, 1.0)}
    changed = {
        **base,
        "label": 1,
        "cur_n_versions_now": 9999,
        "maintainer": "changed",
        "package": "different",
        "group_id": "future",
    }
    features = EvidenceFeatures().fit([base])
    assert features.transform([base]).shape == (1, 46)
    np.testing.assert_array_equal(
        features.transform([base]), features.transform([changed])
    )
    assert not any(
        name.startswith(("cur_", "vman_")) for name in features.get_feature_names_out()
    )


def test_source_and_new_model_hashes_match_manifest():
    for item in json.loads(
        (ROOT / "research/phase9/artifact_manifest.json").read_text()
    )["files"]:
        assert (
            hashlib.sha256((ROOT / item["path"]).read_bytes()).hexdigest()
            == item["sha256"]
        )


def test_zip_inventory_is_metadata_only_and_complete():
    data = central_directory(
        (ROOT / "research/phase9/discovery/zenodo-tail.bin").read_bytes()
    )
    assert len(data) == 103
    assert (
        next(row for row in data if row["name"].endswith("/README.md"))["bytes"] == 3851
    )
    proof = json.loads(
        (ROOT / "research/phase9/discovery/acquisition.json").read_text()
    )
    assert proof["full_archive_downloaded"] is False
    assert proof["zenodo_body_bytes_transferred"] < 100000


def test_http_range_refusal_does_not_consume_large_body():
    class Response:
        status_code, headers = 200, {}

        def raise_for_status(self):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            pass

        def iter_bytes(self, size):
            raise AssertionError("Must not consume a non-range archive")

    class Client:
        def stream(self, *args, **kwargs):
            return Response()

    with pytest.raises(ValueError, match="Range not honored"):
        bounded(Client(), "https://example.test/large.zip", 100, "bytes=-100")


def test_actual_shap_additivity_and_target_separation():
    shap = json.loads((ROOT / "research/phase9/reported/shap.json").read_text())
    assert shap["max_additivity_error"] < 1e-5
    local = shap["local"]
    assert abs(local["base"] + sum(local["values"]) - local["output"]) < 1e-5
    assert len(local["values"]) == 46
    summary = json.loads((ROOT / "research/phase9/summary.json").read_text())
    assert (
        not summary["promoted"]
        and summary["active_application_model"] == "synthetic-naming-v1"
    )


def test_phase9_public_endpoint_fixed_aggregate_only(client_factory):
    client = client_factory()
    result = client.get("/api/v1/ml/phase9")
    assert result.status_code == 200 and result.json()["available"]
    assert result.json()["dataset"]["rows"] == 3330
    assert "test_predictions" not in result.text and "access_token" not in result.text


def test_selected_artifact_reload_reproduces_saved_test_predictions():
    import joblib
    from scipy.special import logit

    from backend.researchlab.phase9.reported import grouped_rows

    path = ROOT / "models/phase9-reported-v1/selected.joblib"
    manifest = json.loads((ROOT / "research/phase9/artifact_manifest.json").read_text())
    item = next(
        item
        for item in manifest["files"]
        if item["path"].replace("\\", "/").endswith("/selected.joblib")
    )
    assert hashlib.sha256(path.read_bytes()).hexdigest() == item["sha256"]
    # Only our own just-verified local artifact is deserialized.
    artifact = joblib.load(path)
    rows, indexes = grouped_rows()
    test = [rows[i] for i in indexes["test"]]
    probability = artifact["model"].predict_proba(test)[:, 1]
    if artifact["calibrator"] is not None:
        probability = artifact["calibrator"].predict_proba(
            logit(np.clip(probability, 1e-7, 1 - 1e-7)).reshape(-1, 1)
        )[:, 1]
    ledger = json.loads(
        (ROOT / "research/phase9/reported/test_predictions.json").read_text()
    )
    np.testing.assert_allclose(
        probability, [r["score"] for r in ledger], atol=1e-12, rtol=0
    )
