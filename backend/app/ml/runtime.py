"""Hash-verified local artifacts, bounded prediction/SHAP and explicit unavailable states."""

import hashlib
import importlib.metadata
import io
import json
from collections import OrderedDict
from functools import lru_cache
from pathlib import Path
from threading import Lock
from time import perf_counter

import joblib
import numpy as np

from backend.app.config import ROOT

from .explain import explain_matrix, make_explainer
from .features import FEATURES, VERSION, extract, normalize


class NamingModel:
    def __init__(self, artifact_dir=None, trust_path=None):
        self.available = False
        self.error = "artifacts_missing"
        self.metadata = {}
        self.cache = OrderedDict()
        self.lock = Lock()
        directory = artifact_dir or ROOT / "models/phase6-naming-v1"
        trust_path = trust_path or Path(__file__).with_name("trusted_artifacts.json")
        try:
            trust = json.loads(trust_path.read_text(encoding="utf-8"))
            blobs = {}
            for name in ["model.joblib", "background.npz", "metadata.json"]:
                path = directory / name
                if path.stat().st_size > 8 * 1024 * 1024:
                    raise ValueError("artifact_size")
                blob = path.read_bytes()
                if hashlib.sha256(blob).hexdigest() != trust["files"][name]:
                    raise ValueError("artifact_hash")
                blobs[name] = blob
            meta = json.loads(blobs["metadata.json"])
            if meta["features"] != list(FEATURES) or meta["feature_version"] != VERSION:
                raise ValueError("feature_incompatibility")
            for package, version in meta["versions"].items():
                if importlib.metadata.version(package) != version:
                    raise ValueError("dependency_incompatibility")
            # Deserialize only the immutable bytes just verified against the source-controlled trust manifest.
            model = joblib.load(io.BytesIO(blobs["model.joblib"]))
            with np.load(
                io.BytesIO(blobs["background.npz"]), allow_pickle=False
            ) as archive:
                background = archive["background"].copy()
            if (
                background.ndim != 2
                or background.shape[1] != len(FEATURES)
                or len(background) > 128
            ):
                raise ValueError("background_shape")
            if list(model.classes_) != [0, 1]:
                raise ValueError("class_incompatibility")
            self.model = model
            self.explainer = make_explainer(model, background, meta["algorithm"])
            self.metadata = meta
            # Startup self-check, including actual SHAP additivity.
            values, base = explain_matrix(
                self.explainer, background[:1], meta["algorithm"]
            )
            if (
                abs(
                    float(base[0] + values[0].sum())
                    - float(model.predict_proba(background[:1])[0, 1])
                )
                > 1e-5
            ):
                raise ValueError("explanation_incompatibility")
            self.available = True
            self.error = None
        except FileNotFoundError:
            self.error = "artifacts_missing"
        except Exception:  # noqa: BLE001 - optional ML failure must preserve authoritative evidence
            self.error = "artifacts_incompatible_or_untrusted"

    def status(self):
        return {
            "schema_version": 1,
            "available": self.available,
            "fallback_reason": getattr(self, "fallback_reason", None),
            "error": self.error,
            "model_version": self.metadata.get("model_version"),
            "algorithm": self.metadata.get("algorithm"),
            "target": self.metadata.get(
                "target", "synthetic naming-pattern classification"
            ),
            "experimental": True,
            "interpretation": "Model output concerns generated naming variants, not overall security or maliciousness.",
        }

    def predict(self, ecosystem, name, explain=True):
        name = normalize(ecosystem, name)
        if not self.available:
            return {**self.status(), "state": "unavailable", "reason": self.error}
        key = (ecosystem, name, explain)
        started = perf_counter()
        with self.lock:
            if key in self.cache:
                self.cache.move_to_end(key)
                cached = json.loads(json.dumps(self.cache[key]))
                cached["cache_hit"] = True
                cached["processing_ms"] = (perf_counter() - started) * 1000
                return cached
            started = perf_counter()
            features = extract(ecosystem, name)
            matrix = np.asarray([[features[f] for f in FEATURES]], dtype=float)
            probability = float(self.model.predict_proba(matrix)[0, 1])
            threshold = self.metadata["threshold"]
            band = self.metadata["abstention_half_width"]
            state = (
                "uncertain"
                if abs(probability - threshold) <= band
                else "naming_indicator"
                if probability > threshold
                else "no_naming_indicator"
            )
            outside = [
                f
                for f, value in features.items()
                if not self.metadata.get("training_feature_bounds", {}).get(
                    f, [-float("inf"), float("inf")]
                )[0]
                <= value
                <= self.metadata.get("training_feature_bounds", {}).get(
                    f, [-float("inf"), float("inf")]
                )[1]
            ]
            if outside:
                state = "uncertain"
            result = {
                **self.status(),
                "ecosystem": ecosystem,
                "name": name,
                "state": state,
                "synthetic_variant_probability": probability,
                "threshold": threshold,
                "abstention_half_width": band,
                "recommended_action": "Verify the intended spelling, publisher and independent registry/advisory findings. Do not auto-install or auto-replace.",
                "limitations": self.metadata["limitations"],
            }
            if outside:
                result["reason"] = (
                    "Some name features are outside training ranges; the model output is extrapolative and the assessment abstains."
                )
                result["out_of_range_features"] = outside
            if explain:
                values, bases = explain_matrix(
                    self.explainer, matrix, self.metadata["algorithm"]
                )
                contributions = [
                    {
                        "feature": f,
                        "value": float(features[f]),
                        "contribution": float(values[0, i]),
                    }
                    for i, f in enumerate(FEATURES)
                ]
                error = abs(float(bases[0] + values[0].sum()) - probability)
                if error > 1e-5:
                    return {
                        **self.status(),
                        "state": "unavailable",
                        "reason": "explanation_consistency_failed",
                    }
                top = sorted(contributions, key=lambda x: -abs(x["contribution"]))[:3]
                result["shap"] = {
                    "method": self.metadata["shap"]["method"],
                    "scale": "synthetic-positive probability",
                    "base_value": float(bases[0]),
                    "model_output": probability,
                    "additivity_error": error,
                    "contributions": contributions,
                    "summary": "; ".join(
                        f"{r['feature'].replace('_', ' ')} {'increased' if r['contribution'] > 0 else 'decreased'} the model score"
                        for r in top
                    ),
                    "limitations": "SHAP explains this model relative to its training background. It is not causal proof or evidence of malicious intent.",
                }
            result["cache_hit"] = False
            result["processing_ms"] = (perf_counter() - started) * 1000
            self.cache[key] = result
            while len(self.cache) > 512:
                self.cache.popitem(last=False)
            return json.loads(json.dumps(result))

    def enrich(self, report):
        if report.strategy.value != "hybrid":
            return report
        for index, item in enumerate(report.results):
            if index >= 100:
                item.ml = {
                    "schema_version": 1,
                    "state": "unavailable",
                    "reason": "Bounded naming assessment limit reached (100 identities).",
                }
                continue
            if item.dependency.reference_kind in {"invalid", "local", "unsupported"}:
                item.ml = {
                    "schema_version": 1,
                    "state": "unsupported",
                    "reason": "Unsupported identity; no naming inference was made.",
                }
                continue
            try:
                item.ml = self.predict(
                    item.dependency.ecosystem.value, item.dependency.name
                )
            except Exception:  # noqa: BLE001 - optional ML failure must preserve authoritative evidence
                item.ml = {
                    "schema_version": 1,
                    "state": "unavailable",
                    "reason": "naming_assessment_failed",
                }
        return report


@lru_cache(maxsize=1)
def get_model():
    return NamingModel()
