# DepTrust AI: Phase 1 report

Completed 4 December 2026. Research title: **An Explainable Hybrid Framework for Detecting Hallucinated and Risky Software Dependencies in AI-Generated Code**. Final evaluation is 12 December 2026. This report distinguishes verified source facts from proposed work.

## 1. Environment verification

Verified Node 22.13.0, npm 11.4.2, Python 3.11.9, Git 2.47.1.windows.2 and Windows PowerShell 5.1. The dedicated project `.venv` is isolated and contains only pip/setuptools. The workspace began with `.git` and `.venv`, with no app or commits. All Python commands used that `.venv`; no package was installed. [Evidence](../research/evidence/environment.json).

## 2. Verified research papers

USENIX 2025 **We Have a Package for You!** is the main peer-reviewed reference. **Names Can Hurt** (August 2026 preprint) is especially close prior art and already combines registry checks with Random Forest. Additional verified primary records cover **Beyond Typosquatting** (USENIX 2023), **An Analysis of Malicious Packages in Open-Source Software in the Wild** (arXiv v3 with DSN 2025 reference), and **The Range Shrinks, the Threat Remains** (November 2026 v4 preprint). Access depth differs and is stated per source. IEEE document 10764941 could not be identified reliably. [Authors, versions, methods, findings and caveats](../research/LITERATURE_REVIEW.md).

## 3. Verified GitHub repositories

All five supplied repositories were publicly accessible. Trend Micro has an MIT license; SlopScan has Apache-2.0. Spracks and ChrisDHolman claim MIT in READMEs without a license file in the inspected trees. micro1 has a root Apache-2.0 license but conflicting attribution text and separately licensed contents. These ambiguities block blind reuse, not citation. Additional verified implementations include the Names Can Hurt companion, OSV-Scanner, pip-audit and GuardDog. [Detailed review, pinned SHAs and sizes](../research/REFERENCE_REPOSITORIES.md).

## 4. Best reusable dataset candidates

Prefer Trend Micro's small MIT JSONL as AI-origin observations: independently parsed **1,400 records**, not unique labels. Add selected frozen OSV advisory/version cases and clear OpenSSF/Datadog report metadata. Audit all selected labels before evaluation. Do not equate missing, vulnerable and malicious packages. The USENIX Zenodo ZIP is **9.9 GB** and was not downloaded; the companion CSV needs provenance/leakage review. No audited benign/malicious training corpus has been established. [Suitability and acquisition plan](../research/DATASET_ANALYSIS.md).

## 5. Defensible research gap

Evaluate evidence-aware triage across npm/PyPI: separate tasks, exact-version advisory scope, explicit uncertainty, reproducible evidence and explanations. This is an integration/evaluation contribution; “first rules + ML framework” is unsupported. Missing names in ordinary manifests are possible hallucinations or mistakes, not proof of an AI origin. [Research questions and permitted claims](../research/RESEARCH_GAP.md).

## 6. Proposed methodology

Compare registry baseline, registry-plus-OSV baseline, conditional name-only traditional ML, and the proposed evidence-aware framework. Keep label-generating registry signals out of existence-model features; group package identities and prompt families across splits. Measure task-specific accuracy, precision, recall, F1, FPR, FNR, confusion tables, abstention/coverage and scan latency. Preserve unknown outcomes. No experimental performance values exist yet. [Protocol and ML gate](../research/METHODOLOGY.md).

## 7. Final architecture recommendation

React/Vite JavaScript frontend → authenticated FastAPI → passive public npm/PyPI metadata + exact-version OSV → evidence/explanation engine → Supabase Auth/PostgreSQL history → JSON/CSV exports and actual evaluation charts. Range versions stay unresolved; no arbitrary resolution, package execution or malware downloads. Plan owner-based RLS on every exposed table, composite child ownership constraints and server-only writes for computed evidence. No cloud resource was created. [API, schema, policies and security design](ARCHITECTURE.md).

## 8. MVP features

Manifest extraction, registry/version verification, exact-version advisory matching, uncertainty states, explainable findings/recommendations, sign-in and private scan history, downloads and a research dashboard driven by real artifacts. Direct dependencies only. ML/SHAP, code regeneration, source import extraction and transitive scanning are conditional or deferred. [Acceptance criteria and UI handoff](FEATURE_SCOPE.md).

## 9. Recommended dependencies

Core: FastAPI/Uvicorn, httpx, Pydantic/settings, packaging, python-multipart and JWT verification; pytest for focused verification. Frontend: aligned React/ReactDOM, Vite React plugin, Tailwind 4, selected shadcn JavaScript components, Supabase JS and Recharts. Node 22.13.0 meets the inspected frontend engine floors. Current SHAP/NumPy/SciPy releases require Python 3.12; compatible older versions exist for 3.11. Avoid latest-only upgrades and keep ML optional. [Exact candidates, registry evidence and limitations](DEPENDENCY_COMPATIBILITY.md).

## 10. Estimated development effort

**22–30 focused hours** for the required functional MVP across 4–5 December if prerequisites are ready; **10–16 additional hours** for dataset audit and research evaluation during 6–10 December. Freeze on 11 December. A one-day full application plus valid malware ML evaluation is not a defensible promise. [Work packages and calendar](DEVELOPMENT_PLAN.md).

## 11. Blockers and credentials

Supabase resources/keys and working sign-in configuration are needed for cloud history later. No paid LLM key, GPU, npm token, PyPI token or OSV key is required. GitHub credentials are needed only for later requested publication. Dataset quality, ambiguous licenses, external outages and the unresolved IEEE link are documented limitations. Keep any future backend secret key outside chat, Git and all `VITE_` variables. [Blockers and fallback plan](DEVELOPMENT_PLAN.md#blockers-and-credentials).

## 12. Files created and verification performed

Eight requested documents:

- [research/LITERATURE_REVIEW.md](../research/LITERATURE_REVIEW.md)
- [research/RESEARCH_GAP.md](../research/RESEARCH_GAP.md)
- [research/DATASET_ANALYSIS.md](../research/DATASET_ANALYSIS.md)
- [research/REFERENCE_REPOSITORIES.md](../research/REFERENCE_REPOSITORIES.md)
- [research/METHODOLOGY.md](../research/METHODOLOGY.md)
- [docs/ARCHITECTURE.md](ARCHITECTURE.md)
- [docs/FEATURE_SCOPE.md](FEATURE_SCOPE.md)
- [docs/DEVELOPMENT_PLAN.md](DEVELOPMENT_PLAN.md)

Also created root [.gitignore](../.gitignore), this report, [dependency compatibility](DEPENDENCY_COMPATIBILITY.md), and small [research evidence](../research/evidence/) files: environment, repository inventories, package metadata, Trend Micro record summary/license and OSV connectivity.

Verification consisted of local version/isolation checks, public source and license inspection, bounded JSON parsing, registry engine/Python/wheel metadata checks and two successful OSV API probes. These are feasibility checks, not application tests or reproduced paper results. No third-party scripts, source-code fixtures or pickle files were executed. No other project was modified.

## 13. Recommended next implementation step

Build a backend vertical slice: canonical schemas → supported manifest parsing → registry check → exact-version OSV query → explainable JSON report, with focused parser/network/error tests. Supply this contract to Antigravity, then add authentication/history when cloud changes are authorized. Keep the valid deterministic scanner working regardless of the later ML decision.
