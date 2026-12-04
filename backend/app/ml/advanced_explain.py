"""Genuine SHAP of a frozen selected pipeline, with explicit output/link semantics."""

import numpy as np
from scipy.special import expit

from .explain import shap


def feature_names(pipeline):
    features = pipeline["features"]
    if hasattr(features, "get_feature_names_out"):
        try:
            return list(features.get_feature_names_out())
        except AttributeError:
            pass
    # Text-only pipeline's name extractor does not alter TF-IDF vocabulary ordering.
    return list(features["tfidf"].get_feature_names_out())


class AdvancedExplainer:
    def __init__(self, final, background, algorithm):
        self.final = final
        self.base = final.model
        self.algorithm = algorithm
        if not hasattr(self.base, "named_steps"):
            raise ValueError(
                "Ensemble explanation not promoted: full-function SHAP exceeds bounded exact service design"
            )
        matrix = self.base[:-1].transform(background)
        classifier = self.base[-1]
        estimator = getattr(classifier, "estimator_", classifier)
        self.names = feature_names(self.base)
        self.linear = hasattr(estimator, "coef_")
        if self.linear:
            coef = np.asarray(estimator.coef_[0])
            intercept = float(estimator.intercept_[0])
            # Calibration is sigmoid(a*raw_margin+b), so its complete logit remains linear.
            if final.calibrator is not None:
                a = float(final.calibrator.coef_[0, 0])
                b = float(final.calibrator.intercept_[0])
                coef = coef * a
                intercept = intercept * a + b
            self.explainer = shap.LinearExplainer(
                (coef, intercept), shap.maskers.Independent(matrix)
            )
            self.scale = (
                "final calibrated log-odds"
                if final.calibrator is not None
                else "model log-odds"
            )
            self.method = "LinearExplainer interventional; full sigmoid-calibrated decision function"
        else:
            self.explainer = shap.TreeExplainer(
                estimator,
                data=matrix,
                model_output="probability",
                feature_perturbation="interventional",
            )
            self.scale = "underlying uncalibrated synthetic-positive probability"
            self.method = "TreeExplainer interventional; underlying estimator, calibration separate"

    def explain(self, rows):
        matrix = self.base[:-1].transform(rows)
        result = self.explainer(matrix)
        values = np.asarray(result.values)
        bases = np.asarray(result.base_values)
        if values.ndim == 3:
            values = values[:, :, 1]
            bases = bases[:, 1]
        bases = np.broadcast_to(bases, (len(rows),)).copy()
        summed = bases + values.sum(axis=1)
        if self.linear:
            output = summed
            # Check against the ACTUAL final prediction function, not a substituted model.
            error = np.abs(expit(summed) - self.final.predict_proba(rows)[:, 1])
        else:
            output = self.base.predict_proba(rows)[:, 1]
            error = np.abs(summed - output)
        if np.max(error) > 1e-5:
            raise ValueError("Advanced SHAP consistency failed")
        return values, bases, np.asarray(output), error, matrix

    def local(self, row):
        values, bases, output, error, matrix = self.explain([row])
        x = matrix.toarray()[0] if hasattr(matrix, "toarray") else matrix[0]
        # Persist every nonzero contribution; no top-k truncation of the additivity identity.
        contributions = [
            {
                "feature": str(f),
                "value": float(x[i]),
                "contribution": float(values[0, i]),
                "group": "character patterns"
                if str(f).startswith("characters__")
                else "naming structure",
            }
            for i, f in enumerate(self.names)
            if abs(values[0, i]) > 1e-12
        ]
        top = sorted(contributions, key=lambda r: -abs(r["contribution"]))[:3]
        return {
            "method": self.method,
            "scale": self.scale,
            "base_value": float(bases[0]),
            "model_output": float(output[0]),
            "final_probability": float(self.final.predict_proba([row])[0, 1]),
            "output_transform": "sigmoid"
            if self.linear
            else "identity (calibration is separate)",
            "additivity_error": float(error[0]),
            "contributions": contributions,
            "group_contributions": {
                g: sum(r["contribution"] for r in contributions if r["group"] == g)
                for g in ["character patterns", "naming structure"]
            },
            "summary": "; ".join(
                f"{friendly(r['feature'])} {'increased' if r['contribution'] > 0 else 'decreased'} the naming-model output"
                for r in top
            ),
            "limitations": "Associations in this synthetic model are not causal or maliciousness evidence. Log-odds add before applying the sigmoid to obtain the final naming probability."
            if self.linear
            else "This explains the underlying model probability, not a separate calibration mapping; not causal or maliciousness evidence.",
        }


def friendly(name):
    if name.startswith("characters__"):
        return "character pattern " + repr(name.removeprefix("characters__"))
    return name.removeprefix("lexical__").replace("_", " ")
