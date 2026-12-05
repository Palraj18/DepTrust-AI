# Frontend API contract

Backend version **0.8.1**, API prefix **`/api/v1`**. The unchanged scanner core identifies its rule/report format as 0.2.0. Local base URL: `http://127.0.0.1:8000`. The generated [OpenAPI schema](openapi.json) is the authoritative field/type contract; the running schema is `/openapi.json`, Swagger `/docs`, ReDoc `/redoc`.

## Integration boundary

All private routes require a real Supabase access JWT in `Authorization: Bearer <access-token>`. Owner identity comes from verified Auth, never request data. Health and the aggregate research endpoint are unauthenticated. Missing/invalid/expired tokens return 401; unverified accounts return 403; unavailable/unconfigured Auth or storage returns 503. Only loopback clients/hosts are accepted. Allowed origins are `http://localhost:5173` and `http://127.0.0.1:5173`; cross-origin cookies are not used. See [authentication flow](AUTHENTICATION_FLOW.md).

## Routes

| Method/path | Input | Success |
|---|---|---|
| `GET /api/v1/health` | None | Process status/version/local mode; not a check of external API health |
| `POST /api/v1/scans/packages` | JSON `ManualScanRequest` | Complete `ScanReport` including partial checks |
| `POST /api/v1/scans/manifests` | JSON `ManifestScanRequest` | `ScanReport` |
| `POST /api/v1/scans/uploads` | Multipart `file`, `manifest_type`, optional strategy/origin flag | `ScanReport` |
| `GET /api/v1/scans/{scan_id}` | Owned UUID | Persistent historical report, or owned failed-save recovery |
| `GET /api/v1/scans/{scan_id}/report.json` | UUID | Downloadable canonical JSON report |
| `GET /api/v1/scans/{scan_id}/report.csv` | UUID | Downloadable escaped CSV, one row per finding |

| `GET /api/v1/scans` | `limit` 1–100 (20 default), `offset` >=0, `q` <=128 package-name characters, `source`, `category` | `{items,total,limit,offset}` owned history |
| `DELETE /api/v1/scans/{scan_id}` | Owned UUID | `{deleted:true,scan_id}`; missing/other-owner 404 |
| `POST /api/v1/scans/{scan_id}/save` | Owned failed-save UUID; no report body | Retry trusted snapshot persistence |
| `GET /api/v1/dashboard` | None | `{metrics,recent_scans,scope}` from owned saved reports |
| `GET /api/v1/account/profile` | None | Own display name/preferences/timestamps and confirmed email |
| `PATCH /api/v1/account/profile` | `{display_name,preferences}` | Own updated profile |

`GET /health` is an unversioned convenience alias. Scan POSTs return synchronously. Completed scans automatically attempt persistence; inspect `persistence.status` (`saved` or `failed`) rather than assuming HTTP 200 means saved. Saved snapshots have `report_expires_at:null`; retrieval sets `retrieved_from_history:true`, preserving original evidence timestamps. Opening history never rechecks packages. Failed saves return an explicit warning and owner-keyed bounded recovery (default 1,800 seconds, lost on restart). Retry is idempotent and cannot accept client-fabricated report data. Missing and other-owner IDs are both 404. No client report-edit API exists.

History `source` accepts `manual`, `package.json`, `requirements.txt`; `category` accepts `vulnerable`, `malicious`, `missing`, `partial`, or empty. Uploads use their parsed manifest source. Profile name is at most 100 characters; preferences allow only `theme` (light/dark/system), `density` (comfortable/compact), `reduced_motion` (system/always). Unknown fields/owner assignment are rejected. Email/password operations use Supabase Auth directly, not these profile endpoints.

## Requests

### Public research aggregates

`GET /api/v1/research` requires no token within the existing loopback boundary. It returns `schema_version`, `scope`, `availability`, dataset/provenance/supplementary audits, model decision, registry study, advisory study, scaling latency summaries, controlled checks and limitations. It does not return private scan data, per-name observation rows, raw prediction ledgers or raw timing samples. Artifact filenames are internal allowlisted constants, not request parameters. Invalid/missing JSON produces unavailable panels. No pickle/joblib/model upload or inference endpoint exists. The three scanner strategies remain unchanged; no ML-assisted strategy is advertised.

`GET /api/v1/ml/phase9-1` exposes fixed Phase 9.1 dataset, model-comparison, ecosystem, selected SHAP and artifact-provenance aggregates. It never accepts a path or loads research model binaries. The active scan-time model status is reported separately. Candidates remain research previews and do not participate in scans; no training or activation endpoint is available. If a required artifact is absent, malformed, oversized, or inconsistent, the route returns `available:false` rather than fabricated values. Dataset names and raw prediction rows are not returned.

Research artifacts are reproducible public-data aggregates, separate from authenticated operational metrics. UI values must retain the study's task, sample size, evidence time, applicability and caveats. Null metrics must remain unavailable, not converted to zero. See [evaluation](MODEL_EVALUATION.md).

Manual request:

```json
{
  "packages": [
    {"ecosystem": "npm", "name": "lodash", "version": "4.17.20"},
    {"ecosystem": "PyPI", "name": "requests", "version": ">=2.0"}
  ],
  "strategy": "hybrid",
  "ai_generated_origin": false
}
```

Ecosystem strings are exactly `npm` and `PyPI`. Version may be null/omitted; Python supports either a bare pin such as `2.19.1` or a specifier such as `==2.19.1`. npm exact versions require full `major.minor.patch`; tags/ranges remain unresolved. Invalid package identities produce an invalid-dependency result without network access. Invalid Python requirement syntax returns a validation/input error.

Manifest request:

```json
{
  "manifest_type": "package.json",
  "content": "{\"dependencies\":{\"lodash\":\"4.17.20\"}}",
  "strategy": "hybrid",
  "ai_generated_origin": false
}
```

`manifest_type` is `package.json` or `requirements.txt`. The upload route uses the same option fields as form fields, plus `file`. The submitted filename is ignored for path/type decisions; `manifest_type` controls parsing. File text must be UTF-8. The origin flag is caller-declared provenance only; it does not turn a missing-name finding into proven hallucination.

Strategies: `registry_only` disables advisory/heuristic checks; `registry_osv` adds exact-version advisories; `hybrid` also adds metadata heuristics. No ML strategy/model is currently available. Results for disabled checks say `not_checked` rather than successful/negative.

## Report interpretation

Top level: `scan_id`, `scanned_at` (UTC ISO timestamp), `scanner_version`, `strategy`, origin flag/limitations, source type/SHA-256, summary, results, processing duration, partial-failure flag, warnings, limitations and report expiration time. Only the digest of the original source is retained; raw manifest content is not stored.

`summary.total_dependencies` counts unique `(ecosystem, canonical name, requested spec, reference kind)` assessment units. `total_declarations` preserves duplicates/context. Different version pins remain different units. Registry/version maps count states; advisory counts refer to matched dependency units and alias-deduplicated advisories. Suspicious/uncertain counts count findings, so one dependency can contribute more than one. These counts are not research accuracy metrics.

Each result contains:

| Field | Meaning |
|---|---|
| `dependency` | Ecosystem, canonical registry identity, requested spec, exact version/null, reference kind, original declaration contexts and diagnostic |
| `registry` | State/version state, error code/null, available bounded metadata, timestamped evidence |
| `vulnerabilities` | Check state, exact assessed version/null, scope, advisories, evidence and partial-query error/null |
| `findings` | Independent explanations; several can coexist |
| `risk_score` | Metadata-only heuristic index, maximum, threshold, review recommendation/null, missing contributions, rules version and limitations |
| `partial_failure` | Upstream/scan failure or incomplete registry enrichment; inspect still-valid findings |

Registry states: `exists`, `not_found_public`, `unknown`, `unsupported`, `invalid`. Version states: `exists`, `not_found`, `unresolved`, `unknown`, `not_checked`. Advisory states: `matched`, `no_known_advisories`, `unknown`, `not_checked`, `version_unresolved`. Only `exact_version` scope can support a version-specific match. Unknown and unsupported are never safe or confirmed missing.

Metadata may omit/null fields when unavailable. Available versions are capped at 1,000; `versions_truncated` records incomplete history. A large npm document triggers a small version-endpoint fallback; package/version facts may remain available while release age/count and the heuristic score are unknown. `metadata_incomplete` and a partial flag expose this limitation. Do not display the one observed version as the full release history.

Advisories include ID, aliases, upstream summary, references, matching package/affected ranges, raw severity values/vectors, and fixed boundaries only when the source supplies them. No CVSS number is calculated. Fixed boundaries are not guaranteed minimum compatible upgrade recommendations. Reported-malicious findings require source provenance, not just a `MAL-` prefix. `matched` may coexist with an error if later OSV pages failed; retain the matches and display incomplete coverage.

Each finding returns `finding_type`, triage severity, explanation, evidence, confidence limitations, recommendation and rule ID. Evidence returns source, source URL when available, verification timestamp, HTTP status, response digest, cache flag/age and structured details. Triage severity is a rule-defined priority, not a calculated CVSS rating.

## Frontend behavior

Use `fetch` with JSON and show a loading state while a scan runs. Display independent registry, version, advisory and uncertainty states. Do not turn a heuristic zero into a green “safe” badge. Null score means unavailable, not zero. Show evidence freshness and raw missingness. Render descriptions, deprecation messages, advisory summaries and names as escaped text; never insert them through `innerHTML`. Source links are display-only and should use safe link handling.

After POST, render its returned report immediately; use its `scan_id` for owned downloads. Display failed persistence and a retry action clearly. For 413, request a smaller manifest; for 429, respect Retry-After; for a 200 partial report, retain valid results and offer a new scan. Dashboard counts summarize saved reports only, with separate total scans, registered/missing/vulnerable/malicious/suspicious/uncertain packages and recent activity. They are not research accuracy metrics.

```javascript
const response = await fetch('http://127.0.0.1:8000/api/v1/scans/packages', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
  body: JSON.stringify({
    packages: [{ ecosystem: 'npm', name: 'lodash', version: '4.17.20' }],
    strategy: 'hybrid'
  })
});
const body = await response.json();
if (!response.ok) throw new Error(body.error?.message ?? 'Scan failed');
// body is ScanReport. Preserve warnings and partial results in the UI.
```

## Errors, limits and caching

Error shape:

```json
{"error":{"code":"manifest_too_large","message":"Manifest exceeds the configured byte limit."}}
```

Schema errors may add `error.fields` containing locations/types, without submitted values. Statuses: 400 invalid framing/filter, 401 missing/invalid/expired token, 403 unverified account/local boundary, 404 unavailable/other-owner report, 408 body read timeout, 413 size/dependency limit, 415 compressed request body, 422 invalid schema/manifest/encoding, 429 scan capacity/rate limit, 500 sanitized internal error, 503 Auth/database unavailable. Upstream faults normally return a **200 partial report**, not a fabricated negative result.

Defaults: 1 MiB raw request; 256 KiB manifest; 100 declarations before deduplication; 8 KiB per Python requirement declaration; 10-second request-body deadline; 5-second upstream attempt; one transient retry; 8 concurrent upstream calls; 4 active scans; 30 scans/minute; 60-second scan deadline; 5 MiB per upstream response and 32 MiB network-body budget per scan. Successful upstream JSON is cached up to 6 hours in a count/byte-bounded cache; errors and 404s are not cached. Cached evidence retains its original timestamp. Responses use `Cache-Control: no-store`, nosniff and request IDs where middleware handles the response.

See [security design](SECURITY_DESIGN.md), [scoring details](BACKEND_IMPLEMENTATION.md), and [real recorded example](examples/live_scan.json). The synthetic absence probe in the example is a connectivity/control fixture, not observed LLM hallucination ground truth.


## Phase 6 experimental naming ML (0.6.0)

`GET /api/v1/ml/status`, `/info`, `/evaluation`, `/importance` expose public aggregate model metadata and the synthetic experiment. They contain no account/private scan data. `POST /api/v1/ml/predict` and `/explain` require the existing bearer identity and accept only `{"ecosystem":"PyPI","name":"requests"}` (or npm). Name length is 1?214, with ecosystem-specific normalization/validation. Extra fields are rejected (422); unauthenticated calls return401; busy/rate-limited calls return429 with `ml_busy`.

Output schema_version1 includes availability, model_version, target, experimental flag, state (`naming_indicator`, `no_naming_indicator`, `uncertain`, `unavailable`), uncalibrated synthetic_variant_probability, threshold, optional out_of_range_features, cache_hit and processing_ms. Explain adds actual SHAP base_value, model_output, all signed contributions, additivity_error, scale and limitations. Missing/untrusted models return unavailable without fake probability/contributions. SHAP output is in positive synthetic-class probability units; it is not an overall security score.

Hybrid scan reports persist optional `results[].ml`, including model version and SHAP. Registry-only/advisory strategies do not invoke naming inference. Older immutable reports may have no ML field or null; the UI explains this without retrospective scoring. More than100 identities are explicitly unavailable for the bounded naming stage. JSON and formula-safe CSV exports include stored model information. Processing duration includes actual naming enrichment; network/serialization/persistence overhead is separate. Existing summary counts and confirmed security findings are unaffected.

The inference service admits two jobs/process, serializes its model/SHAP access, bounds the cache to512 entries, and limits direct calls to30/account/minute. These in-process limits require shared infrastructure before a multi-worker production deployment. There is no public training, model upload, file path or model-selection parameter.


## Phase 6.1 (0.6.1)

`GET /api/v1/ml/study` serves public aggregate candidate evaluation, dataset, ablation, calibration, learning, ensemble, SHAP and promotion artifacts (no private account data). `POST /api/v1/ml/candidate/explain` requires the existing bearer identity, validates the same ecosystem/name input and shares inference admission/rate limits. It previews only the fixed trusted v2 candidate, never changes active-model selection and never accepts paths/uploads/training. Existing `/ml/predict`, `/ml/explain` and hybrid reports retain active v1 because v2's research promotion gate fails.

Candidate output adds `calibrated`, `calibration_scope` and optional SHAP group totals. For the selected Linear SVM, `shap.scale` states final calibrated log-odds; `base_value + sum(contributions) = model_output`, and sigmoid(model_output) = final_probability = synthetic_variant_probability. `output_transform` explicitly indicates sigmoid. Do not plot these contributions as percentage points. A version/schema mismatch yields unavailable; no fake probability is substituted. Active status can include a sanitized fallback_reason after an unavailable requested candidate; explicit rollback clears it.

Manual/manifest JSON and upload form requests accept optional `scan_name`:1?80 trimmed characters, no control characters. It is persisted in the immutable original JSON report, returned as the same optional field in private history/detail and included in authorized CSV/JSON exports. Old reports remain unnamed and compatible. There is no rename/overwrite-evidence endpoint and no database ownership policy change. IDs and original verification timestamps are unchanged; CSV names retain formula escaping.


## Phase 7 project APIs

All routes below require the existing verified Supabase identity. Missing ownership returns 404 without disclosing whether another account owns the report.

| Method/path | Input | Success |
|---|---|---|
| `POST /api/v1/project/files` | Version 1 `ProjectRequest`, `mode` source/files/manifest/lockfile, files with safe path/content/language, aliases and existing scan options | Schema-version-2 `ScanReport` with optional project graph/coverage/intelligence |
| `POST /api/v1/project/uploads` | Multipart repeated `files`, strategy, optional scan_name/language; one ZIP separately | Same report; ZIP is inspected in memory |
| `POST /api/v1/project/github` | Public repository `url`, optional branch/tag `ref`, existing options | Commit-pinned report or explicit input/quota/upstream error |
| `GET /api/v1/scans/{scan_id}/graph` | Owned UUID | Stored evidenced graph; explicit empty graph for older reports |
| `GET /api/v1/scans/{scan_id}/sbom.json` | Owned UUID | Schema-validated CycloneDX 1.6 JSON attachment |
| `POST /api/v1/scans/compare` | Owned UUIDs `before`, `after` | Dependency changes and separate evidence/model/graph changes |
| `POST /api/v1/scans/{scan_id}/packages/{result_index}/explain` | Owned report/index | Genuine on-demand active-model SHAP, `original_report_changed:false` |

History source filters additionally accept `source_code`, `files`, `project_zip`, `github`, `manifest`, `lockfile`. Old reports default to schema version 1 and need no rewrite. New report.project includes graph, coverage, repository/archive metadata, conflicts and bounded intelligence. The graph retains exact instances and import observations; registry assessment indices deduplicate identities. Unknown versions and unassessed graph components remain explicit.

These are synchronous bounded endpoints. The frontend uses a three-minute request timeout; browser disconnect is not guaranteed server cancellation. Parser, repository/network and input resource failures use sanitized typed errors (400/408/413/422/429/503 as applicable). Malformed supported files can return a saved partial report with file issues. No raw source is retained in a saved report. See the generated OpenAPI schema and [architecture](PHASE_7_SCANNING_ARCHITECTURE.md).


## Phase 8 durable jobs and operations (0.8.0)

Existing synchronous routes remain available. New intake routes return202 and safe job metadata, never a premature report. All private routes require the current verified Supabase bearer token; disabled accounts are rejected. An optional UUID `Idempotency-Key` header deduplicates an owner's canonical input. Reusing a key with different input returns409.

| Method/path | Input/result |
|---|---|
| POST `/api/v1/jobs/manual`, `/manifest` | Existing manual/manifest schemas, including strategy/name/origin |
| POST `/api/v1/jobs/project`, `/github` | Existing project/repository schemas |
| POST `/api/v1/jobs/uploads`, `/manifest-upload` | Existing bounded multipart files/forms |
| POST `/api/v1/jobs/artifacts/sbom` or `/explain` | Owned `report_id`, bounded `result_index` |
| GET `/api/v1/jobs` | Owner list, `state`, `q`, `limit=1..100`, `offset=0..10000` |
| GET `/api/v1/jobs/{id}` | Owner's current persisted stage/count/state/version |
| POST `/api/v1/jobs/{id}/cancel` | Cooperative cancel; running work enters cancellation_requested |
| POST `/api/v1/jobs/{id}/retry` |202 new job ID; only eligible failed/unexpired retained input |
| GET `/api/v1/jobs/{id}/result` | Owner-only completed artifact; original-report deletion revokes access |
| GET `/api/v1/jobs/{id}/events` | Header-authenticated fetch-SSE, bounded45-second connection, real snapshots/heartbeats |
| GET `/api/v1/operations/capabilities` | Public fixed feature flags |
| GET `/api/v1/operations/public-config` | Approved Supabase URL and intentionally public publishable key only |
| GET `/api/v1/operations/access`, `/health` | Current role/enabled state and sanitized dependency health |
| GET `/api/v1/live`, `/api/v1/ready` | Liveness; readiness200/503 |
| GET `/api/v1/admin/{overview|users|jobs|audit}` | Current trusted admin; bounded operational data |
| POST `/api/v1/admin/actions/{role|disable|enable|cancel|retry}` | Admin-only UUID target, explicit `confirmed=true`, optional validated role |
| POST `/api/v1/admin/cache/invalidate` | Audited public/ML cache invalidation |
| GET `/metrics` | Backend-only metrics bearer token; not the user's JWT |

Job states: queued, running, retrying, completed, completed_partial, failed, cancellation_requested, cancelled, expired. `report_id` is available only after atomic verified publication. Leases/input refs/hashes are never public fields. A retry creates a new row and retains the old history; source files are not recreated after expiration.

SSE credentials belong in the Authorization header, never query parameters. The client may provide Last-Event-ID; reconnect returns the latest durable revision rather than replaying an unbounded log. Heartbeats and automatic polling permit refresh/recovery. Ownership is checked before streaming headers and account access is refreshed during the stream. Cancellation and stale-lease checks also run at final transactional publication.

Capacity responses use429 with retry guidance; unconfigured jobs/storage/DB use sanitized503. Cross-owner job/report/result/stream lookup returns404. No API grants arbitrary evidence writes, source execution or self-promotion.
