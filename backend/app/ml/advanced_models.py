"""Serializable probability links and OOF-trained ensembles (no request-time fitting)."""

import numpy as np
from scipy.special import expit, logit
from sklearn.base import BaseEstimator, ClassifierMixin, clone


class ScoreProbability(ClassifierMixin, BaseEstimator):
    """Explicit uncalibrated sigmoid link, avoiding SVC's ungrouped internal calibration."""

    def __init__(self, estimator):
        self.estimator = estimator

    def fit(self, X, y):
        self.estimator_ = clone(self.estimator).fit(X, y)
        self.classes_ = self.estimator_.classes_
        return self

    def predict_proba(self, X):
        p = expit(self.estimator_.decision_function(X))
        return np.column_stack([1 - p, p])

    def decision_function(self, X):
        return self.estimator_.decision_function(X)

    def predict(self, X):
        return self.classes_[(self.predict_proba(X)[:, 1] >= 0.5).astype(int)]


class FrozenEnsemble:
    def __init__(self, models, method, meta=None):
        self.models = models
        self.method = method
        self.meta = meta
        self.classes_ = np.array([0, 1])

    def predict_proba(self, X):
        p = np.column_stack([m.predict_proba(X)[:, 1] for m in self.models])
        result = (
            self.meta.predict_proba(p)[:, 1]
            if self.method == "stacking"
            else (p >= 0.5).mean(axis=1)
            if self.method == "hard"
            else p.mean(axis=1)
        )
        return np.column_stack([1 - result, result])


class FrozenCalibration:
    def __init__(self, model, calibrator=None):
        self.model = model
        self.calibrator = calibrator
        self.classes_ = np.array([0, 1])

    def predict_proba(self, X):
        raw = self.model.predict_proba(X)[:, 1]
        p = (
            self.calibrator.predict_proba(calibration_input(self.model, X))[:, 1]
            if self.calibrator is not None
            else raw
        )
        return np.column_stack([1 - p, p])


def calibration_input(model, X):
    if hasattr(model, "decision_function"):
        return np.asarray(model.decision_function(X)).reshape(-1, 1)
    return logit(np.clip(model.predict_proba(X)[:, 1], 1e-7, 1 - 1e-7)).reshape(-1, 1)
