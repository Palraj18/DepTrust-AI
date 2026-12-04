# Dataset audit

> Phase 6 update (0.6.0): an actual synthetic naming classifier and genuine SHAP are now integrated. Historical hallucination evaluation remains unsupported. See [Phase 6 report](PHASE_6_ML_REPORT.md) and [handoff](PHASE_6_HANDOFF.md); earlier results below retain their original scope.


Audited 4 December 2026. No corpus was accepted as a valid training/holdout source under the prespecified joint package-and-prompt split. Raw public text is stored under ignored `datasets/`; aggregates, checksums and notices are in [research/results](../research/results/).

## Trend Micro candidate

Source: [Trend Micro Slopsquatting](https://github.com/trendmicro/slopsquatting), revision `92cc9f6ad9aa77daae858865c1df1edaa67df8ab`, MIT, copyright Trend Micro Inc. 2025. The acquired JSONL is 1,581,120 bytes, SHA-256 `54e487fbe4fea9feffa6b6660c5e23a6ed58fd7b5539db981a545d5347dced74`, matching the Phase 1 inspection. Exact notice: [TRENDMICRO_LICENSE.txt](../research/results/TRENDMICRO_LICENSE.txt). [Provenance](../research/results/dataset_provenance.json), [audit](../research/results/dataset_audit.json).

| Audit item | Observed |
|---|---:|
| Task/model records | 1,400 |
| Model/workflow groups | 14, each 100 records |
| Prompt IDs | 100 |
| Package mentions | 7,956 |
| Normalized name candidates | 408 |
| Repeated name mentions beyond first occurrence | 7,548 |
| Source-reported-missing mentions | 302 |
| Unique names reported missing | 117 |
| Unique names not flagged missing | 291 |
| Exact duplicate records / conflicting normalized-name labels | 0 / 0 |
| Empty module lists / blank question fields | 314 / 271 |
| Count/subset inconsistencies | 0 |
| Explicit ecosystem labels / per-observation collection timestamps | Unavailable |
| Joint package/prompt connected components | 1, containing all 408 names |

Nonblank question texts were checked: each of the 100 prompt IDs has exactly one whitespace-normalized question. Thus connecting shared prompt IDs is justified rather than merely assuming IDs represent the same task. Empty generations are not successful hallucination-free programs. Python-oriented prompts do not make every reference a valid PyPI distribution; `json`, `uuid`, import aliases and cross-ecosystem names need review. Eleven references were excluded from the current-registry candidate study; this exclusion is not a complete human adjudication of every remaining name.

Historical labels describe source-reported missing references. They are not independently verified maliciousness, vulnerability or current-registry truth. Current presence cannot date a registration or refute a historical absence claim. The source's prompt date is not a reliable per-record collection timestamp.

## Supplementary investigation after resuming execution

The closest small candidate was acquired as bounded text only: [Names Can Hurt companion](https://github.com/sargamsahu1011/package-hallucination-detector), revision `1aeb7f57a8aa3e095317bcf8b0c0e473a1ceba28`. Repository MIT notice is retained [here](../research/results/NAMES_CAN_HURT_LICENSE.txt); upstream generated outputs may have provider terms. No upstream model binary or executable code was fetched for execution. Full raw CSV size: 13,635,517 bytes. [Supplementary audit and hashes](../research/results/supplementary_audit.json).

The raw file contains **3,669 rows**, including **409 empty/unlabeled package entries**. The **3,260 labeled rows** contain **464 distinct normalized names**: 363 source-valid and 101 source-hallucinated names, no contradictory name labels. All 2,640 row labels 0 correspond to HTTP 200; all 620 row labels 1 correspond to HTTP 404. Using status code or metadata presence would directly leak that target. All snapshot dates are 2026-06-05. GitHub stars and last-commit-age fields are entirely missing. There are 58 names overlapping Trend Micro.

Joint package/prompt grouping yields 11 components sized **445, 4, 3, 3, 2, 2, 1, 1, 1, 1, 1**. Only 19 names lie outside the dominant component; this cannot support the planned roughly 70/15/15 independent development/validation/test study with meaningful class denominators. A package-only exploratory split would relax the previously declared protocol after inspecting data and leave prompt-family generalization unresolved. It was not substituted to obtain a score.

Other candidates were reviewed without importing them: [DepScope](https://github.com/cuttalo/depscope-hallucinations-dataset) is CC-BY-NC-SA-4.0 and provides positive reports rather than an independently matched negative cohort; [OpenSSF malicious reports](https://github.com/ossf/malicious-packages) are Apache-2.0 but concern a different security target and lack a matched benign cohort. Pairing them with popular-package negatives would introduce source/age/popularity confounding. No suitable independent replacement was established. The prohibited 9.9 GB artifact was not downloaded.

## Approved alternative studies

1. Descriptive historical/current PyPI-candidate observations: 397 candidates, with uncertainty retained.
2. Four attributed, frozen GitHub/PyPI advisory records with 16 manually annotated exact-version boundary cases; source agreement tests retrieval and scope, not independent vulnerability discovery.
3. Twelve constructed evidence states across three strategies: controlled conformance/ablation, explicitly synthetic.
4. Paired application-cold/warm timings on the advisory manifest and 1/10/50-name metadata workloads.

The supplementary advisory records are [CC BY 4.0 according to OSV's source inventory](https://google.github.io/osv.dev/data/). See [attribution](../research/results/ADVISORY_ATTRIBUTION.md). No malicious code, package archive, source execution, paid generation or manufactured empirical label was used.
