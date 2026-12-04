# Research gap and defensible contribution

Decision date: 4 December 2026. Proposed project title: **DepTrust AI – An Explainable Hybrid Framework for Detecting Hallucinated and Risky Software Dependencies in AI-Generated Code**.

## What the reviewed evidence establishes

Registry lookup, name reconciliation, metadata heuristics, ML classifiers, advisory scanners, and pre-install tools already exist. In particular, [Names Can Hurt](https://arxiv.org/abs/2608.23897) already uses a deterministic/ML hybrid, and its rule comparison challenges any automatic assumption that RF improves results. [SlopScan](https://github.com/c0ri/SlopScan) already offers a metadata-scoring API. [OSV-Scanner](https://github.com/google/osv-scanner) already checks known vulnerabilities. These are prior capabilities, not DepTrust inventions.

The [2026 revalidation](https://arxiv.org/abs/2605.17062v4) highlights historical label changes and import/distribution mismatch. Selected source inspection of SlopScan found proxy features presented in a scoring pipeline. The supplied micro1 benchmark documents constructed trees and capture-time confounds. These are limitations of specific reviewed artifacts, not proven limitations of every existing tool. See [literature](LITERATURE_REVIEW.md) and [repository evidence](REFERENCE_REPOSITORIES.md).

## Feasible gap to investigate

For a bounded npm/PyPI manifest workflow, evaluate whether an evidence-aware framework improves **decision coverage and task-specific correctness** over a registry-only check by combining:

1. Separate package existence, requested-version validity, known vulnerability, reported maliciousness, and heuristic review findings.
2. Explicit abstention for service failures, unsupported sources, missing versions, and inadequate evidence.
3. Timestamped, reproducible evidence and explanations tied to each finding.
4. Evaluation that measures false alarms, missing-evidence behavior, and latency without using label-generating signals as predictive features.

This is a proposed integration and evaluation contribution. It is not a claim that no system supports these properties. Establishing broader novelty would require a systematic search and deeper tool comparisons.

## Research questions and falsifiable expectations

| Question | Evaluation | What would weaken the contribution? |
|---|---|---|
| RQ1: Does the hybrid cover more relevant checks than registry verification alone? | Separate existence/version/advisory tasks, coverage, correct actionable findings | Extra findings are wrong, or stem only from unequal input access |
| RQ2: Does explicit uncertainty prevent misleading absence/safety conclusions? | Fixed timeout/429/5xx/ambiguous-version fault cases; abstention and false-alarm counts | Unknown is frequently converted to nonexistent, or abstention hides poor coverage |
| RQ3: Are explanations traceable and useful? | Evidence-link completeness and a prespecified explanation rubric; reviewer assessment if feasible | Explanations merely repeat risk labels or imply causal proof from metadata |
| RQ4: Does a leakage-controlled lexical ML model add value? | Conditional name-only baseline on audited AI-origin observations with package/prompt-disjoint holdout | ML is no better than simple lexical rules; retain and report this negative result |

Do not promise a significant improvement before experiments. Source lookup against OSV is evidence retrieval, not independent discovery of previously unknown vulnerabilities. A known-malicious report match is a lookup capability, not a learned malware detector.

## Claims the final project may and may not make

Permitted after validation: “DepTrust combines registry and advisory evidence with explainable triage for direct npm/PyPI dependencies, explicitly reporting uncertainty.” Report actual evaluation scope and counts.

Unsupported: “first hybrid,” “detects all hallucinations,” “proves AI wrote this manifest,” “safe because registered,” “all young packages are malicious,” or “SHAP proves why a package is dangerous.” Without authenticated AI-output provenance, report a **nonexistent dependency / possible hallucination or typo**, not a confirmed LLM hallucination. Source provenance and scanner findings are independent fields.

## MVP boundary

The 1–2-day build is a metadata-only scanner with deterministic explanations. Supervised malware classification is deferred: no matched, independently audited benign/malicious feature corpus has been established. An optional lexical existence experiment can support the research title, but must remain an experiment rather than manufacture production authority. The final report must disclose if ML was excluded for validity or time reasons.
