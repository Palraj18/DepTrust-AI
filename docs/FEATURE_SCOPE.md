# Feature scope and acceptance criteria

Planning baseline: 4 December 2026. Working application target: 4–5 December; final evaluation: 12 December 2026. Prioritize a reliable scanner and a truthful research dashboard before visual polish.

## Required MVP

| Feature | Acceptance criterion |
|---|---|
| Manifest input | Pasted/uploaded package.json and supported requirements.txt lines; bounded size/count; errors identify locations; source content never executed |
| Direct dependency extraction | npm sections/scopes and Python extras/markers preserved; declarations distinguish exact pins, ranges, aliases, unsupported URLs and private/workspace sources |
| Registry checks | npm/PyPI exist/not-found/unknown distinction; missing exact version distinct from missing package; no safety claim from existence |
| Exact-version advisory checks | OSV checks only an actual exact assessed version; deduplicated IDs and source links; ranges stay unresolved; empty result described accurately |
| Evidence and recommendations | Separate existence, vulnerability, reported-malicious and heuristic reasons; timestamps, scope, missing inputs and cache age visible |
| Explainable triage | Deterministic reasons first; provisional metadata index only if evidence is complete; no fabricated downloads or maintainer ages |
| Authentication/history | Supabase sign-in and owner-isolated scan/history/report access after resources are supplied; anonymous and cross-user access denied |
| Reports | JSON and CSV downloads with attribution, uncertainty and formula escaping; printable browser report |
| Research dashboard | Import/display actual evaluation artifacts per task, ecosystem and system; confusion table, coverage, precision/recall/F1, FPR/FNR, latency; “not evaluated” before results exist |
| Resilience | Timeout/429/5xx produce unknown or partial results; bounded retries/concurrency; repeat scan shows evidence timestamps rather than hiding cache state |

These are implementation acceptance criteria, not features already delivered. A local scanner can be built without credentials, but authenticated cloud history cannot be marked complete without provisioned Supabase resources and successful isolation tests.

## Conditional research additions

Name-only logistic-regression baseline, lexical RF comparison and model explanations depend on the [dataset/label gate](../research/METHODOLOGY.md). Their absence must be disclosed, not filled with synthetic “results.” A fixed curated similarity vocabulary may support warnings, but it cannot determine the correct replacement dependency automatically. Known-malicious report matching uses selected metadata and exact affected scope; it is not a learned malware verdict.

## Explicitly deferred

- General source-code import extraction and Python import-to-distribution reconciliation. Inputs are distribution manifests in MVP.
- Lockfile and transitive dependency analysis, SAT/semver resolution, private registries and repository crawling.
- Malware source/tarball download, static payload inspection, sandbox execution or automatic installation.
- Automatic dependency replacement, code regeneration, paid LLM integrations, RAG/fine-tuning and continuous monitoring.
- Production-grade hosted operations, team sharing, public reports, browser extensions and CI enforcement.
- PDF generation servers, elaborate animations and a custom component library.

## UI handoff for Antigravity

Provide five surfaces: sign-in, scan input, results/detail, scan history, and research evaluation. Results should show name/ecosystem/requested version, registry/advisory states, evidence freshness and a reason to act. Unknown and unsupported states need clear text; do not label them safe or hide them under a green badge. Charts need numerical/table equivalents. Keep package metadata escaped, keyboard navigation usable, and source details expandable.

Use the API/evidence fields in [architecture](ARCHITECTURE.md) as the handoff contract. Mock data for design must be visibly marked demonstration data and kept outside measured evaluation artifacts. No frontend design or app scaffolding was performed in this phase.
