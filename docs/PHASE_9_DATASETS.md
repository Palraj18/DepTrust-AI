# Phase 9 dataset inventory and provenance

Checked 5 December 2026. No package code, malware payload, third-party pickle or model weights were downloaded or executed. The application uses its existing naming RF; the new source-cohort classifier is research only.

| Source | Actual scope, license and acquisition | Decision |
|---|---|---|
| [Moufid et al., metadata evaluation](https://github.com/hanan2001/malicious-package-detection) | Revision `852bdb486f2262aa7352007b6f71c4fe8243e430`; 7,030,021-byte CSV, 3,330 versions × 472 columns; 203,395-byte partition CSV. Repository LICENSE/README explicitly assign derived data CC BY 4.0, code MIT. | Downloaded metadata only. 2,171 reported-malicious / 1,159 presumed-benign versions; npm 2,505, PyPI 825. New grouped research experiment. Absence of a report is not verified benignness. |
| [DepScope / Rubino](https://github.com/cuttalo/depscope-hallucinations-dataset) | Revision `af72de2655b461f7bd240badb30ccbc4cf26594c`; September 20 snapshot, 116,523 bytes, 161 entries across 18 observed ecosystems. CC BY-NC-SA 4.0. | Acquired with license. 133 source-asserted observed / 28 research-derived. Only 19 observed npm/PyPI rows retained: 6 npm / 13 PyPI, 18 heuristic families. No binary classifier training: no negative cohort or raw generation provenance. |
| [USENIX Zenodo artifact](https://zenodo.org/records/14676377) | 9,934,802,766-byte ZIP64, record CC BY 4.0. HTTP 206 suffix access exposed all 103 directory entries. Only README and one aggregate table extracted, CRC checked. | No full archive or weights acquired. One reproducible inspection transfers 67,361 bytes; initial plus repeated bounded inspections totaled about 200 KB. README explicitly withholds detailed hallucination results; prompts, registry lists and aggregate curves do not supply a classifier cohort. |
| [Spracks GitHub artifact](https://github.com/Spracks/PackageHallucination) | Pinned inventory `bd3031cce6a0007997a0604d3ad3365031ed79b2`; no explicit root license in API. | Metadata inspection only; Zenodo license is scoped to that deposit, not automatically all GitHub files. Detailed labels withheld. |
| [2026 frontier revalidation](https://github.com/churik5/slopsquatting-revalidation-2026) | Revision `5ce38748c480ebae81a2598fd1d06138a493ae5d`, MIT; README/license acquired. | Aggregate results omit package names. Useful methods/literature, not training labels. |
| [Names Can Hurt companion](https://github.com/sargamsahu1011/package-hallucination-detector) | Revision `1aeb7f57a8aa3e095317bcf8b0c0e473a1ceba28`; root MIT; raw CSV inventory 13,635,517 bytes. | Reused previous audit, not re-downloaded. Current 464-name supplementary cohort has prompt/name dependence; existence proxies must not predict their own labels. No new independent hallucination cohort established. |
| [Trend Micro slopsquatting](https://github.com/trendmicro/slopsquatting) | Existing MIT corpus, 1,400 task/model records; prior provenance retained. | Reused prior audit. Connected prompt/name dependence prevents the planned independent historical classification split. |
| [ecosyste.ms spelling pairs](https://github.com/ecosyste-ms/typosquatting-dataset) | Existing CC0-1.0 snapshot, 167 mixed reported/research/synthetic pairs; prior 119 eligible diagnostic pairs retained. | Not a binary malware dataset. No repeated acquisition or relabeling. |
| [OpenSSF malicious reports](https://github.com/ossf/malicious-packages), [OSV source data](https://google.github.io/osv.dev/data/) | Report evidence and exact-version advisories, respectively; licenses depend on source. | Existing independent evidence retained. Missing advisories do not create verified benign labels; vulnerability scope is not hallucination truth. |
| [HF synthetic slopsquatting](https://huggingface.co/datasets/ShravSiddhpura/cybersec-slopsquatting-crag) | Dataset card inspected: deliberately synthetic adversarial suggestions. | No download; not independent real hallucination or malware labels. No license approval inferred from availability alone. |
| Kaggle / malware-package repositories | Search investigated potential sources; results mainly led to source-code payload collections or datasets without verified label provenance/licensing. | No authenticated bulk access, installations or package execution; no unverified training cohort approved. |

## New metadata preparation

`backend/researchlab/phase9/reported.py` parses factual CSV fields only. Package-version join is one-to-one, with no duplicate version keys; labels must be exactly 0/1 and dates parse strictly. Identity normalization uses existing npm and PEP 503 rules. All versions of a package, observed publisher identities, supplied groups and conservative prefix/scope families are unioned before splitting. Unknown publisher identities are not treated as a single publisher. The supplied 1,490 groups become **1,025 conservative groups**; 58 prefix/scope families crossed the supplied partitions. Fresh partitions have zero group overlap. The largest connected group contains 371 versions, so version counts overstate independence.

| Fresh partition | Versions | Groups | Reported / presumed benign |
|---|---:|---:|---:|
| Train | 2,053 | 615 | 1,549 / 504 |
| Calibration | 541 | 102 | 137 / 404 |
| Threshold validation | 232 | 103 | 160 / 72 |
| Test | 504 | 205 | 325 / 179 |

Two training-only grouped CV folds fit vectorizers, scaling and median imputation separately. No identity, publisher string, source report, label, future `cur_*` feature or indiscriminate `vman_*` attribute enters predictors. The 33 naming features use fixed pre-existing anchor vocabularies. Thirteen allowlisted `pit_*` features cover publication-time age, prior releases/frequency, dependency/maintainer counts and documentation/repository/license flags. Historical reconstruction is a source claim, not independently reconstructed by this project. No missing publisher/history was manufactured for synthetic absent names.

The primary test is group-disjoint, not chronological. An **exploratory** temporal sensitivity refit uses within-ecosystem date cuts, purges 1,091 straddling-group rows and fits 1,849 earlier rows before scoring 390 later rows. Its configuration came from the main experiment; it is not a fresh untouched temporal confirmation. No cross-source independent malware validation was available.

The 19 external observations retain historical claims, provider first-seen timestamps, current HTTP evidence and missing values separately. Two overlap earlier naming-fit families; none overlap exact names. Those overlaps are disclosed, and no binary generalization accuracy is calculated. First-seen timestamps do not prove generation time; no fabricated chronological split or negative labels were added.

Provenance: `research/phase9/discovery/acquisition.json`, pinned repository inventories, retained LICENSE/README files, dataset/model `artifact_manifest.json`, and the complete split/CV manifests under `reported/`. Raw CSVs remain in ignored `datasets/phase9/` and are included in the verified recovery archive.
