# Consolidated Phase 4.1 and Phase 5 completion report

4 December 2026, Asia/Kolkata. Application version **0.5.0**; unchanged scanner rule/report core **0.2.0**. The application remains local and working with Phase 4 authentication, Supabase ownership isolation, trusted immutable reports and all four input modes. No database migration was required in these phases.

## Delivered functionality

Phase 4.1 fixes the mobile account menu at its root: portal-based viewport collisions, safe width/height, wrapped long addresses, correct stacking and menu keyboard behavior. It also fixes tablet navigation, mobile modal focus/Escape, skeleton and evidence overflow, drawer accessibility, actual class-based dark utilities, contrast and touch targets. Lazy Three.js, premium visual identity, themes and reduced-motion/low-power fallbacks remain. The credential-free 174-file baseline checkpoint is in `.git/deptrust-checkpoints/before-phase4-1-and-5.zip`.

Phase 5 adds a pinned acquisition/audit/feature pipeline, supplementary-source investigation, current-registry observation study, frozen exact-version advisory-boundary pilot, controlled strategy ablation, paired cache/tier latency experiments, machine-readable ledgers, publication PNG/SVG figures and an actual-results research page. Scanner/results/explainability screens explicitly identify evidence/rules and state that no ML contributed. `GET /api/v1/research` returns allowlisted public aggregates; private account statistics and reports remain separate.

## Dataset audit and ML decision

| Item | Actual finding |
|---|---|
| Trend Micro initial source | MIT; pinned SHA/digest; 1,400 records, 7,956 mentions, 408 names |
| Historical unique labels | 117 reported missing; 291 not flagged; no conflicting normalized labels |
| Missingness/duplicates | 314 empty package lists; 271 blank prompts; zero exact duplicate records; many repeated names |
| Independent split | One shared package/prompt component contains all 408 names |
| Supplementary source | MIT Names Can Hurt companion, pinned 13.6 MB CSV; 3,669 rows, 3,260 labeled rows, 464 names |
| Supplementary split/leakage | Dominant component 445 names; only 19 outside it; 58 overlap initial corpus; source labels exactly map to registry 200/404 |
| Models actually trained/selected | **None**: Dummy, Logistic Regression, Decision Tree and Random Forest remain untrained |
| ML explainability | No SHAP, permutation importance, fitted feature importance or calibrated confidence |

The supplementary investigation was completed after the interrupted execution resumed. It did not establish a valid independently adjudicated replacement for the declared split. Positive-only DepScope reports and different-target OpenSSF malicious reports were not paired with easy popular-package negatives to manufacture labels. The 9.9 GB artifact was not downloaded. This is an explicit validity gate, not a fabricated zero score or unfinished deployment of a valid model.

The 12 descriptive name features and definitions are exported, but not presented as a classifier. Combining registry verification and Random Forest is established prior work. The evaluated contribution is traceability, independent security facts, exact-version scope, honest abstention and comparative behavior. See [dataset audit](DATASET_AUDIT.md), [methodology](ML_METHODOLOGY.md) and [limitations](RESEARCH_LIMITATIONS.md).

## Actual experiment outcomes

- **Registry observation study:** 397 PyPI candidates after 11 review exclusions; 297 found, 77 corroborated absent, 23 uncertain. Historically missing candidates split into 21 currently found, 77 absent, 16 uncertain. Historical collection dates/alias ground truth remain unavailable, so this is descriptive concordance rather than classifier accuracy.
- **Specific-advisory pilot:** 16 boundary cases, 13 dependency versions, four source advisories, three package names. Registry+OSV and hybrid each returned TP=8, TN=8, FP=0, FN=0, unknown=0. Registry-only is inapplicable for advisory detection. The rules added no advisory-detection gain on this pilot; that negative result is retained. These scoped source-agreement scores do not establish broad detection accuracy.
- **Controlled conformance/ablation:** 36/36 checks over 12 constructed evidence states and three strategies, with independent findings, explicit uncertainty and complete explanation fields. This is synthetic logic verification, not observed malware prevalence.
- **Latency:** 18 advisory timing samples plus 54 metadata scaling samples. Advisory-manifest cold/warm p50 ms: registry-only 276.2/50.8; registry+OSV 2,163.5/78.4; hybrid 2,149.6/80.2. At 50 unversioned metadata names: 935.5/224.7, 897.0/238.4 and 1,074.7/363.2 respectively. Three paired repetitions per condition; application caches only are reset. No significance/performance superiority claim is made.

Artifacts and graphs: [recorded results](RESEARCH_RESULTS.md), [evaluation](MODEL_EVALUATION.md), [JSON/CSV/figures](../research/results/). Source timestamps, revisions, checksums, license notices, class/task denominators, uncertainty and scope are retained.

## Files and dependencies

Principal additions are `backend/researchlab/` acquisition, audit, supplementary audit, features, metrics, revalidation, live/controlled evaluation, scaling, plotting and CSV/inventory scripts; `backend/app/research.py`; `backend/tests/test_research.py`; `research/advisory_cases.json`; `research/results/`; frontend research API/charts/tests; and responsive/accessibility/research browser suites.

Modified application files include the account menu, mobile/public navigation, common cards/badges/skeletons/drawers, theme/CSS tokens, hero fallbacks, scanner/results/explainability/research pages, main API registration/version, test configurations and dependency locks. Root/backend/frontend READMEs, API/OpenAPI and the ten Phase 5 documents were updated/created. Earlier phase reports and user research prompts remain intact. No destructive Git operation, unrelated-project change, commit/push or production deployment was performed.

Added frontend dependencies: `@radix-ui/react-dropdown-menu` **2.2.1**; development accessibility tool `@axe-core/playwright` **4.14.1**, with exact resolutions in the lockfile. Added optional research plotting dependencies: NumPy **2.4.6**, Matplotlib **3.11.2**, and their locked binary-wheel dependencies. No scikit-learn, SHAP, PyTorch, upstream pickle, paid model or scanned package was installed/executed. The API does not import plotting packages.

## Verification and build

The final [testing report](PHASE_5_TESTING_REPORT.md) records **139 backend tests**, **33 frontend tests**, **3 live public-API tests**, **18 width/theme browser tests**, **3 accessibility/touch/fallback tests**, **4 research browser tests** and **5 live authentication/history/password browser tests**. Real Supabase ownership checks are recorded separately; test accounts are isolated and cleaned up after browser verification. Lint, compile and pip checks pass. Browser screenshots and machine-readable reports are linked in the testing report.

The production build succeeds. Observed final pre-handoff bundle: main JS about **408.96 kB / 119.73 kB gzip**, research page **15.90 / 4.88 kB**, stylesheet about **45.90 / 9.22 kB**. Existing lazy Three chunk **540.19 / 133.71 kB** retains a nonfatal chunk warning. Local build timing is about 1–3 seconds, not a field performance measurement. Browser tests use the running local development servers, not a public production deployment.

Supabase RLS, auth claims/verification, owner reads/deletes, service-only evidence writes, safe downloads, request limits and local boundaries remain. No schema/policy migration was necessary. Advisors retain only the known leaked-password-protection setting warning. Real secret values are absent from Git-eligible text and frontend production assets; ignored local environments remain configured. Research JSON does not read private history or model binaries.

## Screenshots, remaining work and next phase

Before/after mobile menu evidence and the original full width/theme audit: [Phase 4.1 report](PHASE_4_1_RESPONSIVE_AUDIT.md). Research screenshots: [mobile light](test-results/phase5-research-390-light.png), [mobile dark](test-results/phase5-research-390-dark.png), [desktop light](test-results/phase5-research-1440-light.png), [desktop dark](test-results/phase5-research-1440-dark.png).

Remaining manual work: supervisor review of labels/task/split design; a genuinely independent licensed corpus before ML; real inbox SMTP/verification/recovery testing; physical-device/cross-browser accessibility review; and a separate production design if deployment is later requested. No current implementation task requires sharing a credential. Do not describe the pilot as a universal security-accuracy result or claim the first registry+RF system.

Recommended next phase is research validation and report/viva preparation: review the audited negative feasibility result, expand independently annotated advisory/uncertainty cases, prospectively collect a clean external cohort, then reconsider a small lexical experiment only after the gate passes. Exact application and reproduction commands are in [handoff](PHASE_5_HANDOFF.md). Existing start commands remain:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

In a second terminal at the project root:

```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173` and `/research`. Already-running servers need not be duplicated.
