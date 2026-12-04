# Research methodology and evaluation protocol

Status: proposed on 4 December 2026; no fitted model or experimental results. Goal: an achievable evaluation of evidence-aware dependency verification, not a claim to infer maliciousness from package popularity.

## Research units and labels

Use `(ecosystem, canonical_name, requested_spec, assessed_version, evidence_time)` as the security-check unit. Package identity groups ignore versions for splitting. Track AI-origin reference provenance separately. For a manifest without generation evidence, measure non-existence detection, not confirmed LLM hallucination.

Evaluate five distinct outputs: extraction correctness; package existence; version existence; exact-version known-advisory matching; reported-malicious matching. Heuristic review is a separate exploratory triage layer. An insufficient-evidence result is an explicit outcome in every task. One dependency may have several findings.

## Systems to compare

| System | Behavior | Fair comparison |
|---|---|---|
| B0 registry baseline | Correct normalization and passive npm/PyPI lookup; 404 distinct from service failure | Existence/version tasks and latency. It has no vulnerability detector: report that capability N/A rather than inventing an advisory F1. |
| B0+ advisory baseline | Same parser/registry adapter plus direct exact-version OSV lookup; no heuristic score | Required strong engineering comparator: establishes whether scoring/explanations add anything beyond a conventional advisory scanner. |
| B1 traditional ML, conditional | Logistic regression using character n-grams; optionally a small RF with lexical features | Offline **name-only existence prediction** on audited AI-reference observations. Exclude registry outputs and metadata-presence proxies. Do not present this as a malware model or superior online registry oracle. |
| H proposed hybrid | B0+ evidence plus reported-malicious lookup, transparent review rules, explicit abstention, evidence-linked recommendations | Same requests, evidence dates and task labels; ablate heuristic rules/uncertainty. A B1 score, if validated, remains an auxiliary “name needs review” indicator and never overrides a registry fact. |

The registry-existence baseline may already be essentially perfect for resolvable public identities. Expect no existence-accuracy gain from ML when online registry truth is available. The proposed benefits are extra task coverage, error handling and explanation, which must be measured directly. Metadata-only malware ML is out of scope without independently audited matched labels.

## Acquisition and adjudication

1. Freeze source revisions and label dates using the [dataset protocol](DATASET_ANALYSIS.md). Keep synthetic inputs in a separate fixture manifest.
2. Select real observations before seeing detector results. Record inclusion/exclusion rules, ecosystem, alias decisions, reference type and ambiguity. Do not pick only cases the heuristic catches.
3. For missing packages, use canonical public-registry requests with known-existing controls and repeat negative responses; mark private sources, invalid names and unresolved aliases separately. A current 404 cannot prove historical non-existence. Keep source-era and rescan labels in different columns and report drift.
4. For vulnerability cases, manually inspect advisory package/version intervals and fixed boundaries; freeze the source. Do not derive expected labels by running the exact same client function under test. This evaluates retrieval/implementation correctness, not independent vulnerability discovery.
5. For malicious-report cases, verify report scope and affected version. Exclude or separately tag spam, proof-of-concept and disputed cases. No report is not a benign label.
6. Have a supervisor review a small label sample if available. Otherwise disclose single-researcher adjudication; do not invent agreement statistics or reviewers.

## Conditional ML gate and leakage controls

Time-box label audit and baseline setup to approximately three hours after the scanner works. Proceed only with documented reusable real observations, both classes, meaningful canonical package identities, and a holdout with at least 20 unique examples per class. That minimum still supports only a small exploratory study. If unmet, mark B1 “not evaluated: insufficient suitable labels,” not zero accuracy or a synthetic success.

Use approximately 70/15/15 train/validation/test with seed 42 if group sizes allow. Construct connected groups from canonical package identity and shared prompt/template families; no package or prompt family may span splits. If grouping produces one dominant component, obtain a separate prompt-family holdout or report that a valid split was infeasible. For source/model transfer use a distinct external holdout and remove all overlapping package identities. Report sizes/class counts after grouping, not desired percentages alone.

Exclude registry status, existence, release/version count, missing metadata, fetched-description presence, known-advisory membership, dataset filename, source label and model ID as predictive features for existence. Keep name itself as input to the lexical model, but never allow the same name in training and test. Fit vectorizers, reference vocabularies, imputation, feature selection and calibration on training only; validation chooses thresholds; touch test once. Limit RF tuning to a prespecified small grid. Any top-package similarity reference must be frozen independently before test evaluation.

Do not use popularity/maintenance heuristics to create “malicious” labels and then train a model on the same heuristics. For a future malware model, require campaign/time-disjoint positives, reviewed matched negatives and historical feature snapshots; current data suitability does not meet that requirement.

## Transparent heuristic scoring and explanations

Production facts precede any score. Keep existence, version, advisory, malicious report and uncertainty as separate fields. For a small optional metadata review index, propose capped contributions: recent first observed release <30 days = 10; only one recorded release = 5; close to a curated popular-name reference = 15. Total 0–30, with a provisional review threshold of 20. These weights are human choices, not learned or calibrated probabilities. They require validation before release. A zero index means “no selected metadata flags,” not “safe.”

Missing metadata yields an unavailable contribution, not zero evidence of risk or safety. Do not redistribute missing weights. Calculate no combined numeric index if required inputs are incomplete; still display known individual reasons. Exact-version advisory matches and credible malicious reports create separate priority findings, never an invented CVSS score. Similarity suggests manual verification and does not authorize auto-replacement.

For every reason retain rule/model version, input value, threshold, missingness, evidence timestamp/URL, and recommendation. For B1 logistic regression show influential character features cautiously: they explain the prediction, not malicious behavior. RF permutation importance is global. SHAP is optional only after a useful, validated model exists; explain model output scale/background choice and do not mix SHAP values with heuristic contributions.

## Metrics and denominators

Positive classes are explicitly: absent package (E), missing exact requested version (V), affected exact version (A), or reported-malicious exact version/name scope (M). Calculate separate results by task and npm/PyPI. For A/M, exclude unpinned/unsupported cases from binary truth evaluation but count them in operational coverage. For extraction, manually labeled dependency references define precision/recall; also report version/source-span correctness.

For decided predictions, `accuracy=(TP+TN)/(TP+TN+FP+FN)`, `precision=TP/(TP+FP)`, `recall=TP/(TP+FN)`, `F1=2TP/(2TP+FP+FN)`, `FPR=FP/(FP+TN)`, `FNR=FN/(FN+TP)`. Zero denominator means N/A with the denominator shown. Also report balanced accuracy and PR-AUC only for meaningful scored models; avoid accuracy headlines on imbalanced corpora.

Do not hide abstentions. Publish a **2 × 3 table**: true positive/negative versus predicted positive/negative/unknown. Let `U+`/`U-` be unknown outputs on positive/negative labels. Publish coverage `decided/N`, unknown rate, and operational detection recall `TP/(TP+FN+U+)`. Report unresolved-positive fraction `U+/all_positives` alongside ordinary FNR; abstention is not automatically a correct negative or false positive. Compare selective metrics at matched coverage, and never claim improvement from abstaining on hard examples alone.

For explanation quality, measure percentage of findings with a valid source/time/rule record and use a fixed rubric: factual support, correct scope, clear uncertainty and actionable recommendation. These are separate from detection accuracy. No formal user study is claimed without participants, consent and an actual protocol.

## Latency, ablations and reproducibility

Measure monotonic wall-clock time for parsing, each service, decision generation and complete scan. Use prespecified 1/10/50-dependency manifests; five warm and five cold repeats per size if practical. Report p50/p95, sample size, concurrency, network conditions, cache hit rate, timeouts, partial scans and response sizes. A latency target is not a measurement. Never clear or include training caches differently between compared methods without disclosure.

Use identical frozen evidence for offline comparisons. Compare H with B0+; remove heuristics to measure review overhead, and test uncertainty behavior with synthetic fault injection. Synthetic fault results establish robustness on controlled conditions, not real-world prevalence. Keep timeout/429/5xx outcomes separate from HTTP 404.

Compute 95% bootstrap intervals grouped by canonical package/prompt component, rather than by duplicate rows. Small positive denominators make intervals wide; disclose pilot status. Report disagreements and negative findings. Retain dataset/split hashes, dependency locks, seed, software versions, thresholds, raw predictions and timing aggregates. Never publish fabricated dashboard values. Empty evaluation panels must say “not evaluated.”
