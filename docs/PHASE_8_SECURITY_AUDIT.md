# Phase 8 targeted security audit

Date:4 December 2026. Scope is local authenticated application changes and the intended existing Supabase project. No deployment, real-user privilege grant, database reset, training or purchased service occurred.

## Verified controls and evidence

| Area | Control | Actual evidence |
|---|---|---|
| Identity | Signature/issuer/audience/expiry/confirmed-account verification; current disable/role checks | Existing auth regressions; real two-account auth/history suite |
| Ownership | Owner-filtered API operations and RLS/column grants for jobs/attempts/events/reports | `phase8-live.json`, `phase8-security-live.json` |
| Privilege escalation | Trusted role table, service-only RPCs, no metadata-based grant | Actual direct REST write/RPC denial; fake `user_metadata.role=admin` still gets 403 |
| Admin mutations | Explicit confirmation, current-role recheck, self-lockout rejection, atomic audit/provisioning | Live role/disable/audit checks; no real account auto-promoted |
| Task execution | JSON UUID-only messages; lease fencing and transactional immutable report publication | Stale lease, repeated delivery/finalization, cancellation and retry live checks |
| Artifact privacy | Owned original report required; original deletion revokes saved artifact access | Actual native SBOM completion then source-report delete/result 404 |
| Temporary files | Private ACL/0700, UUID paths, hashes, size/quota/TTL, no reparse traversal | New storage and threaded quota/deletion regression tests |
| Resource abuse | Atomic PG queue/admission/rate limits plus optional Redis rate gate | Unit fault tests and live job limits; controlled Locust workload |
| Public cache | Restricted public data, versioned keys, bounded schema/JSON, original timestamps, failure fallback | Fake-Redis tests; actual Redis execution blocked |
| ML privacy | Cache only registry-confirmed identities; version-aware schema; no source/report/SHAP caching | Model cache poisoning/unverified-name regression |
| SSRF/source | Existing fixed origins, URL/path/ZIP/parser/time/file/node protections; no source execution | All retained project security regressions and live browser modes |
| Metrics/logs | Protected separate targets, fixed labels, sanitized structured fields | Live protected metrics + worker smoke; source/configuration review |
| Containers | Pinned image digests, non-root, capabilities dropped, internal Redis, mounted secrets | Static configuration tests; actual image/runtime scanning blocked |

The controlled five-user load test exposed a quota/deletion race: a worker could unlink an input while another submission counted file sizes. Deletion now holds the same cross-process quota lock. The eligibility check also tolerates a completion between metadata reads. A threaded regression exercises concurrent submissions/deletions; corrected load results are retained separately from the initial failure CSV.

## Database migration safety

The already-applied durable-job table migration was inspected rather than replayed. Necessary incremental fixes used targeted function replacement. A separate request-capacity migration adds private admission slots. Both timestamps are recorded as applied; previous migrations/data remain intact. The inspection SQL records RLS, column privileges, service-only function grants, duplicate-attempt counts, event revisions and lease consistency. No unrestricted operational table grants were introduced.

Trusted functions use an explicit empty search path and qualified objects. The user/report ownership checks stay server-side even when an admin inspects operational job metadata. The service key bypasses RLS by design and therefore stays backend-only; it is never supplied by browser input. Model artifacts remain on the trusted local hash allowlist, never accepted from uploads/task messages.

## Known limitations and blocked checks

The Supabase advisor plugin returned permission denied. CLI catalog/RLS checks and actual authenticated Data API tests succeeded; this is not a successful advisor run. A dashboard owner can review the project's advisor list separately.

The existing leaked-password-protection warning was investigated. [Supabase's official password-security documentation](https://supabase.com/docs/guides/auth/password-security) restricts leaked-password protection to Pro plans and above. No plan upgrade was purchased and no password validation was weakened. Existing strong-password UI/account checks remain; fixture accounts use administratively confirmed reserved-domain addresses, so actual confirmation/reset email delivery is not established by these tests.

Real Redis authentication/TTL/eviction and broker restart tests, Linux Celery execution, image vulnerability scanning and Grafana rendering remain unverified because Docker/Redis are absent. Python/npm advisory audits cover locked package versions, not the entire future OS/container supply chain or unknown vulnerabilities. Image digests are reproducible references, not proof of vulnerability absence.

The local cache fallback is per process; Redis outage can increase upstream traffic, bounded by existing transport/resource limits. Cooperative cancellation cannot instantly stop a bounded native parser thread already running. Expired inputs cannot be retried; the user must resubmit. Native process-log files retain a previous copy on restart rather than providing centralized log storage. Monitoring has no privileged host/container exporter. These limits are documented, not hidden behind invented health values.

Known-value credential scans cover source/checkpoints and built assets, excluding intentionally public publishable configuration from the backend-secret check. Private env files, local accounts, process records, input volumes, generated monitoring credentials and dependencies are excluded from recovery archives. Final CRC/per-file hashes and frozen-model checks are recorded with the checkpoint.
