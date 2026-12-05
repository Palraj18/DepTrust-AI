"""Real Phase 6.1 artifacts, fold isolation, calibrated SHAP and fail-closed lifecycle."""

import json
from types import SimpleNamespace

import pytest
from scipy.special import expit

from backend.app.config import ROOT
from backend.app.ml.advanced_features import (
    ADVANCED_FEATURES,
    numeric_features,
    representation,
)
from backend.app.ml.advanced_runtime import AdvancedNamingModel
from backend.app.ml.lifecycle import get_candidate_model
from backend.researchlab.phase6_1.prepare import HELDOUT, OPERATIONS, transform


def artifact(name):
    return json.loads((ROOT / "research/phase6_1" / name).read_text(encoding="utf-8"))


def test_actual_splits_isolate_all_families_and_heldout_transformations():
    rows = artifact("split_manifest.json")
    groups = {
        s: {r["family"] for r in rows if r["split"] == s}
        for s in ["train", "calibration", "validation", "test"]
    }
    for a, a_groups in groups.items():
        for b, b_groups in groups.items():
            if a != b:
                assert not a_groups & b_groups
    old = json.loads((ROOT / "research/phase6/split_manifest.json").read_text())
    assert not set.union(*groups.values()) & {r["family"] for r in old}
    assert len({(r["ecosystem"], r["name"]) for r in rows}) == len(rows)
    assert not set(HELDOUT) & {r["transformation"] for r in rows}
    for fold in artifact("cv_manifest.json"):
        assert not set(fold["train_families"]) & set(fold["validation_families"])
        assert (
            set(fold["train_families"]) | set(fold["validation_families"])
            == groups["train"]
        )


@pytest.mark.parametrize("operation", OPERATIONS + HELDOUT)
def test_transformations_are_reproducible(operation):
    assert transform("npm", "@scope/package-name", operation) == transform(
        "npm", "@scope/package-name", operation
    )
    assert transform("npm", "@scope/package-name", operation).startswith("@scope/")


def test_tfidf_vocabulary_fits_only_supplied_training_names():
    train = [
        {"ecosystem": "npm", "name": "alpha-package"},
        {"ecosystem": "npm", "name": "beta-package"},
    ] * 2
    features = representation("hybrid").fit(train)
    names = features.get_feature_names_out()
    assert not any("zzzz" in f for f in names)
    matrix = features.transform([{"ecosystem": "npm", "name": "zzzzzz"}])
    assert matrix.shape[1] == len(names)
    assert list(numeric_features("npm", "alpha-package")) == list(ADVANCED_FEATURES)


@pytest.mark.parametrize(
    "ecosystem,name",
    [
        ("PyPI", "requests"),
        ("npm", "@types/node"),
        ("PyPI", "a" * 210),
        ("npm", "odd-123_name"),
    ],
)
def test_actual_calibrated_function_and_shap_are_consistent(ecosystem, name):
    model = get_candidate_model()
    assert model.available
    result = model.predict(ecosystem, name)
    shap = result["shap"]
    total = shap["base_value"] + sum(r["contribution"] for r in shap["contributions"])
    assert total == pytest.approx(shap["model_output"], abs=1e-7)
    assert float(expit(total)) == pytest.approx(
        result["synthetic_variant_probability"], abs=1e-7
    )
    assert result["calibrated"] and shap["additivity_error"] < 1e-5
    assert sum(shap["group_contributions"].values()) == pytest.approx(
        total - shap["base_value"]
    )
    assert model.predict(ecosystem, name)["cache_hit"]


def test_untrusted_advanced_bytes_rejected_before_deserialization(
    tmp_path, monkeypatch
):
    (tmp_path / "model.joblib").write_bytes(b"not trusted")
    trust = tmp_path / "trust.json"
    trust.write_text(json.dumps({"files": {"model.joblib": "0" * 64}}))

    def forbidden(*args, **kwargs):
        raise AssertionError("Untrusted artifact deserialized")

    monkeypatch.setattr("joblib.load", forbidden)
    assert not AdvancedNamingModel(tmp_path, trust).available


def test_failed_candidate_promotion_and_missing_candidate_fallback(
    tmp_path, monkeypatch
):
    from backend.app.ml import lifecycle

    registry = tmp_path / "registry.json"
    monkeypatch.setattr(lifecycle, "REGISTRY", registry)
    lifecycle.activate("synthetic-naming-v1")
    assert (
        lifecycle.get_active_model().metadata["model_version"] == "synthetic-naming-v1"
    )
    with pytest.raises(ValueError, match="promotion gates"):
        lifecycle.activate("synthetic-naming-v2", regression_passed=True)
    registry.write_text(json.dumps({"active": "synthetic-naming-v2"}))
    lifecycle.get_active_model.cache_clear()
    monkeypatch.setattr(
        "backend.app.ml.advanced_runtime.AdvancedNamingModel",
        lambda: SimpleNamespace(available=False),
    )
    assert (
        lifecycle.get_active_model().metadata["model_version"] == "synthetic-naming-v1"
    )
    lifecycle.get_active_model.cache_clear()


def test_candidate_api_is_authenticated_and_never_changes_active_model(client_factory):
    from backend.app.auth import require_user

    client = client_factory()
    result = client.post(
        "/api/v1/ml/candidate/explain", json={"ecosystem": "PyPI", "name": "requests"}
    )
    assert (
        result.status_code == 200
        and result.json()["model_version"] == "synthetic-naming-v2"
    )
    assert (
        client.get("/api/v1/ml/status").json()["model_version"] == "synthetic-naming-v1"
    )
    client.app.dependency_overrides.pop(require_user)
    assert (
        client.post(
            "/api/v1/ml/candidate/explain",
            json={"ecosystem": "PyPI", "name": "requests"},
        ).status_code
        == 401
    )


def test_phase9_1_public_summary_preserves_preview_boundary_and_active_model(client_factory):
    client = client_factory()
    response = client.get("/api/v1/ml/phase9-1")
    assert response.status_code == 200
    data = response.json()
    assert data["available"] is True
    assert data["active_model"]["model_version"] == "synthetic-naming-v1"
    assert data["status"] == "research_preview_only"
    assert data["pypi"]["selected"]["model"] == "Static Extra Trees"
    assert data["pypi"]["eligible_rows"] == 201
    assert data["npm"]["eligible_rows"] == 452
    assert data["shap"]["features"] == 30
    assert data["shap"]["max_additivity_residual"] < 1e-5
    assert "predictions" not in data and "package_names" not in data


def test_phase9_1_public_summary_fails_closed_for_incomplete_artifacts(
    client_factory, monkeypatch
):
    monkeypatch.setattr(
        "backend.app.ml.routes.phase9_1_artifact",
        lambda filename: [] if filename == "acquisition.json" else {},
    )
    response = client_factory().get("/api/v1/ml/phase9-1")
    assert response.status_code == 200
    assert response.json() == {"schema_version": 1, "available": False}


def test_project_name_is_saved_with_original_evidence_and_escaped_in_export(
    client_factory,
):
    client = client_factory()
    response = client.post(
        "/api/v1/scans/packages",
        json={
            "scan_name": "=Budget project",
            "packages": [{"ecosystem": "npm", "name": "lodash", "version": "4.17.20"}],
        },
    )
    assert response.status_code == 200
    report = response.json()
    assert report["scan_name"] == "=Budget project"
    assert (
        client.get("/api/v1/scans").json()["items"][0]["scan_name"] == "=Budget project"
    )
    assert (
        client.get("/api/v1/scans/" + report["scan_id"]).json()["scan_name"]
        == "=Budget project"
    )
    assert (
        "'=Budget project"
        in client.get("/api/v1/scans/" + report["scan_id"] + "/report.csv").text
    )
    assert (
        client.post(
            "/api/v1/scans/packages",
            json={
                "scan_name": "bad\nname",
                "packages": [{"ecosystem": "npm", "name": "lodash"}],
            },
        ).status_code
        == 422
    )
