# Evaluation: actual results and task boundaries

> Phase 6 update (0.6.0): an actual synthetic naming classifier and genuine SHAP are now integrated. Historical hallucination evaluation remains unsupported. See [Phase 6 report](PHASE_6_ML_REPORT.md) and [handoff](PHASE_6_HANDOFF.md); earlier results below retain their original scope.


No trained-model evaluation exists: the data gate failed. The implemented alternative studies are separate and must not be collapsed into an overall security accuracy score.

## Specific-advisory boundary retrieval pilot

[Manually annotated cases](../research/advisory_cases.json) were fixed from four source records before querying the detector: PYSEC-2018-28, PYSEC-2023-74, GHSA-35jh-r3h4-6jhm and GHSA-29mw-wpgm-hmr9. Cases cover requests, lodash and lodash-es, before/at introduced/fixed boundaries. There are **16 advisory-specific cases**, **8 affected and 8 unaffected**, across **13 unique dependency versions**. A false label means this particular advisory does not apply; other advisories may still apply.

| Strategy | Applicable | TP / TN / FP / FN | Precision / recall / F1 | Coverage | Unknown |
|---|---|---|---|---:|---:|
| Registry only | No advisory detector | Not applicable | Not applicable | Not applicable | 16 in raw capability ledger |
| Registry + OSV | Yes | 8 / 8 / 0 / 0 | 1.0 / 1.0 / 1.0 | 16/16 | 0 |
| Evidence + rules | Yes | 8 / 8 / 0 / 0 | 1.0 / 1.0 / 1.0 | 16/16 | 0 |

Selective accuracy is 1.0 and FPR/FNR are 0 for the two applicable strategies **on these cases only**. Both confusion matrices are `[[8,0,0],[0,8,0]]`, columns negative/positive/unknown, rows unaffected/affected. Registry-only raw decisions are all unknown because the capability is disabled; no zero accuracy is assigned. The heuristic layer adds no advisory detection gain in this pilot. This negative comparison is retained.

Results measure source-advisory agreement and retrieval conformance, not novel vulnerability discovery, general hallucination accuracy or malware detection. Cases are deliberately selected and correlated by four advisories and three package names. No significance claim or unreliable bootstrap interval is presented for this tiny cohort. ROC-AUC and PR-AUC are null because there is no suitable continuous validated predictor.

Artifacts: [full JSON](../research/results/advisory_evaluation.json), [predictions CSV](../research/results/advisory_predictions.csv), [metrics CSV](../research/results/advisory_metrics.csv), [source records](../research/results/advisory_sources.json). Tests independently verify annotations against frozen source ranges and recompute metrics from raw predictions.

## Metric implementation

`metrics.py` reports TP/TN/FP/FN plus unknown-positive/unknown-negative, a 2×3 confusion matrix, selective accuracy/precision/recall/F1/FPR/FNR, coverage, abstention and operational recall `TP/(TP+FN+U+)`. Zero denominators produce null, not perfect scores. Metrics are validated with hand-calculated nonperfect/abstaining examples. Descriptive historical/current concordance is never passed off as classifier accuracy.

## Controlled behavior and ablation

Twelve explicitly constructed states × three strategies yielded **36/36 expected conformance checks**. These include registered, absent, timeout, rate limit, missing version, unsupported reference, vulnerable, malicious-and-absent, incomplete metadata, young lookalike, OSV outage and unresolved version. Facts can coexist; a weak metadata signal is not maliciousness; no unknown becomes a false absence; missing inputs do not yield a zero heuristic score. The heuristic-on/off comparison is an engineering ablation, not proof of improved human decisions. Field completeness is tested, not human explanation quality. [Raw results](../research/results/controlled_evaluation.json).

## Latency

The same advisory manifest was scanned in each strategy for three paired application-cold/warm repetitions. Cold starts a new application JSON cache; DNS, HTTP connections, TLS, OS and CDN caches are not reset. Median milliseconds:

| Strategy | Cold p50 | Warm p50 | Cold p95 | Warm p95 |
|---|---:|---:|---:|---:|
| Registry only | 276.2 | 50.8 | 1,037.5 | 54.3 |
| Registry + OSV | 2,163.5 | 78.4 | 2,306.1 | 85.4 |
| Evidence + rules | 2,149.6 | 80.2 | 2,160.4 | 89.1 |

The separate scaling study recorded **54 timings**: 3 strategies × 3 sizes (1/10/50) × 3 repeats × 2 cache conditions. It uses the first 50 alphabetically sorted currently-found PyPI candidates, unpinned, so no exact-version OSV call occurs. This isolates metadata workload. Zero partial scans occurred in that run. At 50 names, cold/warm p50 ms were registry-only **935.5/224.7**, registry+OSV **897.0/238.4**, hybrid **1,074.7/363.2**. Between-strategy differences include network variability and cannot establish causation. The protocol used three, rather than the originally proposed five, repetitions per cell; report small n and avoid significance claims. [Raw scale timings](../research/results/scaling_latency.json), [CSV](../research/results/scaling_latency.csv).
