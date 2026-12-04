"""Hash-verified bounded v2 service; preserves the immutable v1 fallback."""

import hashlib
import importlib.metadata
import io
import json
from collections import OrderedDict
from pathlib import Path
from threading import Lock
from time import perf_counter

from backend.app.config import ROOT

from .advanced_explain import AdvancedExplainer, feature_names
from .advanced_features import ADVANCED_FEATURES, VERSION, numeric_features
from .features import normalize
from .runtime import NamingModel


class AdvancedNamingModel(NamingModel):
    def __init__(self, artifact_dir=None, trust_path=None):
        self.available = False
        self.error = "artifacts_missing"
        self.metadata = {}
        self.lock = Lock()
        self.cache = OrderedDict()
        directory = artifact_dir or ROOT / "models/phase6_1-naming-v2"
        trust_path = trust_path or Path(__file__).with_name("trusted_advanced.json")
        try:
            trust = json.loads(trust_path.read_text(encoding="utf-8"))
            blobs = {}
            for name in ["model.joblib", "metadata.json", "background.json"]:
                path = directory / name
                if path.stat().st_size > 8 * 1024 * 1024:
                    raise ValueError("artifact_size")
                data = path.read_bytes()
                if hashlib.sha256(data).hexdigest() != trust["files"][name]:
                    raise ValueError("artifact_hash")
                blobs[name] = data
            meta = json.loads(blobs["metadata.json"])
            if meta["feature_version"] != VERSION:
                raise ValueError("feature_version")
            for package, version in meta["versions"].items():
                if importlib.metadata.version(package) != version:
                    raise ValueError("dependency_version")
            import joblib

            self.model = joblib.load(io.BytesIO(blobs["model.joblib"]))
            if meta.get("features") != list(ADVANCED_FEATURES):
                raise ValueError("ordered_numeric_schema")
            names = feature_names(self.model.model)
            if hashlib.sha256(
                json.dumps(names, ensure_ascii=True).encode()
            ).hexdigest() != meta.get("transformed_feature_names_sha256"):
                raise ValueError("fitted_vocabulary_schema")
            background = json.loads(blobs["background.json"])
            if not 1 <= len(background) <= 128:
                raise ValueError("background_size")
            self.explainer = AdvancedExplainer(
                self.model, background, meta["algorithm"]
            )
            self.explainer.local({"ecosystem": "PyPI", "name": "requests"})
            self.metadata = meta
            self.available = True
            self.error = None
        except FileNotFoundError:
            self.error = "artifacts_missing"
        except Exception:  # noqa: BLE001 - optional model failures must preserve verified evidence
            self.error = "artifacts_incompatible_or_untrusted"

    def predict(self, ecosystem, name, explain=True):
        name = normalize(ecosystem, name)
        if not self.available:
            return {**self.status(), "state": "unavailable", "reason": self.error}
        started = perf_counter()
        key = (ecosystem, name, explain)
        with self.lock:
            if key in self.cache:
                self.cache.move_to_end(key)
                result = json.loads(json.dumps(self.cache[key]))
                result["cache_hit"] = True
                result["processing_ms"] = (perf_counter() - started) * 1000
                return result
            row = {"ecosystem": ecosystem, "name": name}
            p = float(self.model.predict_proba([row])[0, 1])
            q = self.metadata["threshold"]
            band = self.metadata["abstention_half_width"]
            numeric = numeric_features(ecosystem, name)
            bounds = self.metadata["training_feature_bounds"]
            outside = [
                f
                for f, value in numeric.items()
                if not bounds[f][0] <= value <= bounds[f][1]
            ]
            state = (
                "uncertain"
                if outside or abs(p - q) <= band
                else "naming_indicator"
                if p > q
                else "no_naming_indicator"
            )
            result = {
                **self.status(),
                "ecosystem": ecosystem,
                "name": name,
                "state": state,
                "synthetic_variant_probability": p,
                "threshold": q,
                "abstention_half_width": band,
                "calibrated": self.metadata["calibrated"],
                "calibration_scope": "Separate synthetic calibration families; not a security probability.",
                "recommended_action": "Check intended spelling and publisher against independent registry/advisory evidence. Do not auto-install or auto-replace.",
                "limitations": self.metadata["limitations"],
                "out_of_range_features": outside,
            }
            if outside:
                result["reason"] = (
                    "Some lexical features are outside training ranges; this marginal check abstains and does not cover every distribution shift."
                )
            if explain:
                result["shap"] = self.explainer.local(row)
            result["processing_ms"] = (perf_counter() - started) * 1000
            result["cache_hit"] = False
            self.cache[key] = result
            while len(self.cache) > 512:
                self.cache.popitem(last=False)
            return json.loads(json.dumps(result))
