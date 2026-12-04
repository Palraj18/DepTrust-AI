"""Task-specific metrics with visible abstentions and undefined denominators."""
import math
from collections import Counter


def ratio(numerator, denominator):
    return numerator / denominator if denominator else None


def binary_metrics(truth, predictions):
    if len(truth) != len(predictions):
        raise ValueError('Truth and predictions must have identical sample counts')
    if any(type(v) is not bool for v in truth) or any(v is not None and type(v) is not bool for v in predictions):
        raise ValueError('Expected boolean truth and boolean/None decisions')
    counts = Counter((actual, predicted) for actual, predicted in zip(truth, predictions))
    tp, tn, fp, fn = (counts[True, True], counts[False, False], counts[False, True], counts[True, False])
    up, un = counts[True, None], counts[False, None]
    total, decided = len(truth), tp + tn + fp + fn
    return {'n': total, 'decided': decided, 'tp': tp, 'tn': tn, 'fp': fp, 'fn': fn,
            'unknown_positive': up, 'unknown_negative': un,
            'confusion_matrix': [[tn, fp, un], [fn, tp, up]],
            'matrix_rows': ['negative_truth', 'positive_truth'], 'matrix_columns': ['negative', 'positive', 'unknown'],
            'accuracy': ratio(tp + tn, decided), 'precision': ratio(tp, tp + fp), 'recall': ratio(tp, tp + fn),
            'f1': ratio(2 * tp, 2 * tp + fp + fn), 'false_positive_rate': ratio(fp, fp + tn),
            'false_negative_rate': ratio(fn, fn + tp), 'coverage': ratio(decided, total),
            'abstention_rate': ratio(up + un, total), 'operational_recall': ratio(tp, tp + fn + up),
            'unresolved_positive_fraction': ratio(up, tp + fn + up), 'roc_auc': None, 'pr_auc': None,
            'auc_note': 'No continuous validated model score for this task.'}


def percentile(values, quantile):
    if not values:
        return None
    if any(not math.isfinite(v) or v < 0 for v in values) or not 0 <= quantile <= 1:
        raise ValueError('Invalid nonnegative timing samples/quantile')
    values = sorted(values); index = (len(values) - 1) * quantile
    low = int(index); high = min(low + 1, len(values) - 1)
    return values[low] + (values[high] - values[low]) * (index - low)
