# Evidence-aware hybrid framework

> Phase 6 update (0.6.0): an actual synthetic naming classifier and genuine SHAP are now integrated. Historical hallucination evaluation remains unsupported. See [Phase 6 report](PHASE_6_ML_REPORT.md) and [handoff](PHASE_6_HANDOFF.md); earlier results below retain their original scope.


The working scanner preserves three strategies: `registry_only`, `registry_osv`, `hybrid`. No `ml_assisted` option is exposed because no model passed validation. Missing model artifacts cannot disable registry/advisory scanning; no model binary is loaded.

```mermaid
flowchart LR
  A[Authenticated bounded input] --> B[Manifest and identity parsing]
  B --> C[Fixed public registry lookup]
  B --> D[Exact-version OSV query when enabled]
  C --> E[Independent evidence findings]
  D --> E
  E --> F[Optional transparent metadata rules]
  F --> G[Private trusted immutable snapshot]
  G --> H[Owned history and exports]
  R[Separate reproducible research scripts] --> J[Public aggregate research JSON]
  J --> K[Research charts and limitations]
```

Package existence, exact version existence, known vulnerability, reported-malicious provenance, weak review indicators and insufficient evidence remain independent. A removed malicious package may be absent and reported malicious at once. A range is not a known installed version. An unavailable registry yields unknown; only corroborated public absence yields a missing-package finding. Rule scores never overwrite source facts.

The current-registry observation study retained **23 uncertain cases**, including 15 uncorroborated absence checks, six scan IO-budget limits and two oversized responses. It did not manufacture missing labels. Authentication and persistence are unchanged: every private endpoint validates Supabase identity; owned reads/deletes use user JWT/RLS; only the backend writes trusted evidence. No database migration or destructive production-data operation was necessary for Phase 4.1/5.

`GET /api/v1/research` is a new public, local-boundary endpoint containing allowlisted, fixed-path aggregate JSON only. It excludes per-name observations, raw prediction ledgers, raw timing samples and private account data. It accepts no artifact path, model upload or remote target. Missing/invalid artifacts produce unavailable panels. Research metrics are not private dashboard statistics. Browser data is escaped text and charts have accessible table equivalents.

The existing four input modes, findings/drawers, original evidence timestamps, JSON/CSV downloads, failed-save recovery and ownership protections remain. Controlled heuristic-on/off evaluation passed 36 checks; live source-boundary comparison found equal advisory results for OSV and rule hybrid. This supports the documented architecture but does not prove improved security accuracy over existing scanners.
