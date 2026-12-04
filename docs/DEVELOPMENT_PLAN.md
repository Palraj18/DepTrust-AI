# Development plan

Start date: **4 December 2026**, Asia/Calcutta. Working MVP target: **5 December 2026**. Final evaluation: **12 December 2026**. This is an individual project; estimates assume focused work and working external APIs. Phase 1 delivers documents, not an application.

## Feasibility decision

A narrow metadata-only scanner is feasible in two intensive days. A rigorously validated supervised malware model, full transitive resolver and polished product are not credible commitments in that window. Implement the full required scan workflow first, then spend the remaining week on real evaluation and the research narrative. Do not trade label validity for a displayed ML score.

## MVP work estimate: 22–30 focused hours

| Work package | Hours | Completion evidence |
|---|---:|---|
| Trusted dependency locks and backend/frontend scaffold | 1–2 | Isolated environment, reviewed manifests, reproducible commands |
| Manifest parsers and normalization | 4–5 | Supported examples and malformed/alias/URL/marker cases tested; no execution |
| Registry and OSV adapters | 3–4 | Pins verified; errors/404/429 separated; bounded I/O, retries and cache |
| Evidence decisions and explanations | 2–3 | Fact fields, abstentions and scoped recommendations consistent |
| Supabase Auth/history with ownership controls | 3–4 | Resources available; RLS/grants tested with two users and anonymous requests |
| Functional React views and Antigravity handoff | 4–5 | Sign-in, scan, results, history; loading/partial/error states usable |
| Reports and research artifact dashboard | 2–3 | JSON/CSV exports, actual metrics import, empty-state honesty |
| End-to-end verification and fixes | 3–4 | Browser → API → source evidence → owned storage → report tested |

Day 1 can cover the first four packages (10–14 hours). Day 2 covers the remainder (12–16 hours). These are demanding days, not a guarantee; allow a local end-to-end prototype first if cloud setup is delayed. Supabase history/auth remain incomplete until configured and verified, even if the scanner works locally.

## Calendar and research work

- **4 December:** scaffold API contract, implement parsers and adapters, return truthful JSON reports. Keep frontend design work separable.
- **5 December:** authentication/history, usable UI, exports, failure handling and end-to-end checks. Freeze MVP scope; record any unfulfilled acceptance criteria.
- **6–7 December:** acquire small licensed text subsets, adjudicate labels, freeze task-specific test sets, record source/snapshot changes. Budget approximately 4–6 hours.
- **8–9 December:** run baselines, optional lexical ML only if its gate passes, ablations, latency measurements and grouped uncertainty intervals. Budget approximately 4–6 hours; capture raw predictions and actual counts.
- **10 December:** analyze false alarms and limitations; populate research dashboard from artifacts. Budget approximately 2–4 hours.
- **11 December:** code/report freeze, reproducible demo, screenshots, bibliography and presentation rehearsal; retain a clearly marked evidence replay for network outages.
- **12 December:** final evaluation; do not silently replace stored evidence with fresh inconsistent measurements.

Additional research effort is roughly **10–16 hours**, separate from the 22–30-hour MVP estimate. Source license/label problems can reduce evaluated scope. Report that reduction openly. A failed ML comparison is a valid finding; a fabricated successful one is not.

## Blockers and credentials

1. **Supabase not provisioned in this phase.** Later need project URL and publishable key, and a backend secret key only if using the trusted-writer architecture. Configure the secret locally in ignored environment storage; never paste it into frontend code, research data or reports. Project creation/schema changes need a separately authorized implementation phase; none occurred here.
2. **Auth onboarding:** email confirmation and redirect settings must work. Use a controlled evaluator account prepared before the demo; do not depend on last-minute email delivery. Check current free-plan limits before relying on them; no paid service is required by design.
3. **Dataset ground truth remains unaudited.** Usable class counts, historical timestamps, aliases and label provenance may block ML. Use the prespecified fallback in the methodology rather than generating fake labels.
4. **Reference reuse ambiguity:** Spracks/ChrisDHolman lack complete license files; micro1 has contradictory attribution text. Cite ideas and write original implementation unless rights are clarified.
5. **IEEE document identity unresolved.** It is not required for a valid core literature review; omit unsupported claims pending verified metadata.
6. **Git:** repository is initialized but had no commits at inspection. GitHub hosting/push credentials are only required later if publication is requested. No token is needed for basic public npm/PyPI/OSV queries; optional GitHub API enrichment is deferred.
7. **External outages and limits:** public API availability is a dependency. Distinguish live scans from timestamped replay; do not present replay as a fresh check.

## Next concrete implementation step

In the next implementation phase, create a small FastAPI skeleton and canonical dependency/result schemas, add the two manifest parsers, then implement registry and exact-version OSV adapters with focused tests for version ambiguity, 404 versus timeout, aliases, and unsupported sources. Produce a single working JSON scan before styling. Provision Supabase only after that separate phase authorizes cloud changes; supply the API contract to Antigravity.

No implementation, package installation, model training, database provisioning, git commit, remote push or message to a third party was performed during Phase 1.
