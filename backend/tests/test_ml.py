"""Actual local artifacts, synthetic split integrity, inference and SHAP tests."""

import hashlib
import json

import numpy as np
import pytest
from sklearn.base import clone

from backend.app.config import ROOT, Settings
from backend.app.engine import explain
from backend.app.ml.features import ANCHORS, FEATURES, extract, family, normalize
from backend.app.ml.runtime import NamingModel, get_model
from backend.app.models import (
    Advisory,
    AdvisoryResult,
    Evidence,
    ManualPackage,
    PackageResult,
    RegistryResult,
    ScanReport,
    ScanSummary,
    Strategy,
)
from backend.app.parsers import parse_manual
from backend.researchlab.phase6.prepare import mutations


def test_production_model_package_matches_trusted_hashes_and_active_model():
    active = json.loads((ROOT / "backend/app/ml/active_model.json").read_text())
    assert active["active"] == "synthetic-naming-v1"
    packages = [
        ("phase6-naming-v1", "trusted_artifacts.json", ["model.joblib", "background.npz", "metadata.json"]),
        ("phase6_1-naming-v2", "trusted_advanced.json", ["model.joblib", "background.json", "metadata.json"]),
    ]
    for folder, manifest_name, names in packages:
        manifest = json.loads((ROOT / "backend/app/ml" / manifest_name).read_text())
        for name in names:
            packaged = ROOT / "deployment/models" / folder / name
            assert hashlib.sha256(packaged.read_bytes()).hexdigest() == manifest["files"][name]


def test_synthetic_split_has_no_family_name_or_anchor_leakage():
    rows = json.loads((ROOT / "datasets/phase6/dataset.json").read_text())["rows"]
    groups = {
        s: {r["family"] for r in rows if r["split"] == s}
        for s in ["train", "validation", "test"]
    }
    assert not (
        groups["train"] & groups["test"]
        or groups["train"] & groups["validation"]
        or groups["test"] & groups["validation"]
    )
    assert len({(r["ecosystem"], r["name"]) for r in rows}) == len(rows)
    anchors = {family(e, n) for e in ANCHORS for n in ANCHORS[e]}
    assert not anchors & set.union(*groups.values())
    for row in rows:
        assert row["label"] == int(row["origin"] == "generated_variant")
        assert row["family"] == family(row["ecosystem"], row["parent"])


def test_generator_and_shared_feature_extraction_are_reproducible():
    assert mutations("npm", "@types/node") == mutations("npm", "@types/node")
    assert extract("PyPI", "my_package") == extract("PyPI", "my-package")
    assert list(extract("npm", "@types/node")) == list(FEATURES)
    assert not {
        "registry_status",
        "label",
        "advisory_id",
        "parent",
        "metadata_present",
    } & set(FEATURES)


@pytest.mark.parametrize(
    "ecosystem,name",
    [
        ("PyPI", "../key"),
        ("npm", "@bad/.."),
        ("npm", "UpperCase"),
        ("PyPI", ""),
        ("npm", "a" * 215),
        ("invalid", "thing"),
        ("PyPI", "a\npassword"),
    ],
)
def test_inference_identity_validation(ecosystem, name):
    with pytest.raises(ValueError):
        normalize(ecosystem, name)


def test_missing_model_and_untrusted_hash_are_never_loaded(tmp_path, monkeypatch):
    model = NamingModel(tmp_path, tmp_path / "absent.json")
    assert (
        not model.available
        and model.predict("PyPI", "requests")["state"] == "unavailable"
    )
    (tmp_path / "model.joblib").write_bytes(b"untrusted serialized bytes")
    trust = {"files": {"model.joblib": "0" * 64}}
    (tmp_path / "trust.json").write_text(json.dumps(trust))

    def forbidden(*_args, **_kwargs):
        raise AssertionError("Untrusted artifact deserialized")

    monkeypatch.setattr("backend.app.ml.runtime.joblib.load", forbidden)
    model = NamingModel(tmp_path, tmp_path / "trust.json")
    assert not model.available and model.error == "artifacts_incompatible_or_untrusted"


@pytest.mark.parametrize(
    "ecosystem,name",
    [
        ("PyPI", "requests"),
        ("PyPI", "reqeusts"),
        ("npm", "@types/node"),
        ("npm", "react"),
    ],
)
def test_shap_matches_actual_model_positive_probability(ecosystem, name):
    model = get_model()
    assert model.available
    result = model.predict(ecosystem, name)
    values = extract(ecosystem, name)
    actual = float(
        model.model.predict_proba(np.asarray([[values[f] for f in FEATURES]]))[0, 1]
    )
    shap = result["shap"]
    assert result["synthetic_variant_probability"] == pytest.approx(actual)
    assert shap["base_value"] + sum(
        v["contribution"] for v in shap["contributions"]
    ) == pytest.approx(actual, abs=1e-5)
    assert shap["additivity_error"] < 1e-5
    assert len(shap["contributions"]) == len(FEATURES)
    result["shap"]["contributions"].clear()
    cached = model.predict(ecosystem, name)
    assert cached["cache_hit"] is True
    assert len(cached["shap"]["contributions"]) == len(FEATURES)  # cache copy isolation


def test_extreme_names_abstain_and_model_is_not_a_security_probability():
    result = get_model().predict("PyPI", "a" * 210)
    assert result["state"] == "uncertain" and result["out_of_range_features"]
    assert "not overall security" in result["interpretation"]


def test_selected_model_reproduces_predictions_using_training_only():
    rows = json.loads((ROOT / "datasets/phase6/dataset.json").read_text())["rows"]
    train = [r for r in rows if r["split"] == "train"]
    matrix = np.asarray(
        [[extract(r["ecosystem"], r["name"])[f] for f in FEATURES] for r in train]
    )
    selected = get_model()
    replica = clone(selected.model).fit(matrix, [r["label"] for r in train])
    np.testing.assert_allclose(
        replica.predict_proba(matrix[:20]),
        selected.model.predict_proba(matrix[:20]),
        atol=1e-12,
    )


def test_model_background_is_training_only():
    rows = json.loads((ROOT / "datasets/phase6/dataset.json").read_text())["rows"]
    train = {
        tuple(extract(r["ecosystem"], r["name"]).values())
        for r in rows
        if r["split"] == "train"
    }
    with np.load(
        ROOT / "models/phase6-naming-v1/background.npz", allow_pickle=False
    ) as archive:
        assert all(tuple(row) in train for row in archive["background"])


def test_inference_api_auth_validation_and_public_model_status(client_factory):
    client = client_factory()
    status = client.get("/api/v1/ml/status")
    assert status.json()["available"]
    for path in ["predict", "explain"]:
        response = client.post(
            "/api/v1/ml/" + path, json={"ecosystem": "npm", "name": "@types/node"}
        )
        assert response.status_code == 200 and response.json()["model_version"]
        assert (
            client.post(
                "/api/v1/ml/" + path,
                json={"ecosystem": "npm", "name": "safe", "model_path": "/tmp/evil"},
            ).status_code
            == 422
        )
    from backend.app.auth import require_user

    client.app.dependency_overrides.pop(require_user)
    assert (
        client.post(
            "/api/v1/ml/explain", json={"ecosystem": "PyPI", "name": "requests"}
        ).status_code
        == 401
    )


def test_naming_score_cannot_override_malicious_or_vulnerability_evidence():
    dep = parse_manual(
        [ManualPackage(ecosystem="PyPI", name="requests", version="2.19.1")],
        Settings(_env_file=None),
    )[0]
    ev = Evidence(source="controlled_fixture")
    registry = RegistryResult(state="exists", version_state="exists", evidence=[ev])
    advisories = AdvisoryResult(
        state="matched",
        scope="exact_version",
        assessed_version="2.19.1",
        advisories=[
            Advisory(
                advisory_id="CONTROL-MAL",
                summary="Controlled malicious report",
                reported_malicious=True,
                malicious_evidence="fixture",
                evidence=[ev],
            ),
            Advisory(
                advisory_id="CONTROL-VULN",
                summary="Controlled vulnerability",
                evidence=[ev],
            ),
        ],
    )
    findings, score = explain(
        dep, registry, advisories, Settings(_env_file=None), Strategy.hybrid
    )
    item = PackageResult(
        dependency=dep,
        registry=registry,
        vulnerabilities=advisories,
        findings=findings,
        risk_score=score,
    )
    snapshot = item.model_dump(mode="json", exclude={"ml"})
    report = ScanReport(
        strategy="hybrid",
        ai_generated_origin=False,
        source_type="manual",
        source_sha256="0" * 64,
        summary=ScanSummary(
            total_dependencies=1,
            total_declarations=1,
            registry={"exists": 1},
            versions={"exists": 1},
            vulnerable_dependencies=1,
            reported_malicious_dependencies=1,
            unique_advisories=2,
            suspicious_findings=0,
            uncertain_findings=0,
            unsupported_dependencies=0,
            partial_failures=0,
        ),
        results=[item],
        processing_duration_ms=0,
        partial_failure=False,
        warnings=[],
    )
    get_model().enrich(report)
    assert report.results[0].model_dump(mode="json", exclude={"ml"}) == snapshot
    assert {"known_vulnerability", "reported_malicious"} <= {
        f.finding_type for f in item.findings
    }


def test_hybrid_stores_actual_ml_and_baselines_stay_unchanged(client_factory):
    from backend.tests.conftest import scan

    client = client_factory()
    hybrid = scan(client).json()
    baseline = scan(client, strategy="registry_osv").json()
    assert hybrid["results"][0]["ml"]["shap"]["additivity_error"] < 1e-5
    assert baseline["results"][0]["ml"] is None
    report_id = hybrid["scan_id"]
    historical = client.get("/api/v1/scans/" + report_id).json()
    assert historical["results"][0]["ml"] == hybrid["results"][0]["ml"]
    assert (
        "ml_shap_contributions"
        in client.get("/api/v1/scans/" + report_id + "/report.csv").text
    )


def test_expensive_inference_rejects_when_capacity_is_exhausted(client_factory):
    from backend.app.ml import routes

    client = client_factory()
    previous = routes.capacity

    class Exhausted:
        def locked(self):
            return True

    try:
        routes.capacity = Exhausted()
        response = client.post(
            "/api/v1/ml/explain", json={"ecosystem": "PyPI", "name": "requests"}
        )
        assert response.status_code == 429
        assert "ml_busy" in response.text
    finally:
        routes.capacity = previous
