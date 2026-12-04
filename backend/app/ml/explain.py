"""Actual SHAP on the synthetic-positive model output, in probability units."""

import warnings

import numpy as np

with warnings.catch_warnings():
    warnings.filterwarnings(
        "ignore",
        message=r"The set_(bad|under|over) function will be deprecated.*",
        category=PendingDeprecationWarning,
    )
    import shap


def make_explainer(model, background, algorithm):
    if algorithm in {"Random Forest", "Extra Trees", "XGBoost"}:
        return shap.TreeExplainer(
            model,
            data=background,
            model_output="probability",
            feature_perturbation="interventional",
        )
    return shap.Explainer(
        lambda x: model.predict_proba(x)[:, 1],
        shap.maskers.Independent(background),
        algorithm="permutation",
        seed=42,
    )


def explain_matrix(explainer, matrix, algorithm):
    if algorithm in {"Random Forest", "Extra Trees", "XGBoost"}:
        result = explainer(matrix, check_additivity=False)
    else:
        result = explainer(matrix, max_evals=3 * (2 * matrix.shape[1] + 1))
    values = np.asarray(result.values)
    base = np.asarray(result.base_values)
    if values.ndim == 3:
        values = values[:, :, 1]
        base = base[:, 1]
    return values, np.broadcast_to(base, (len(matrix),)).copy()
