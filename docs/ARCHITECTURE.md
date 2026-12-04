# DepTrust AI: proposed MVP architecture

Design verified against current service documentation on 4 December 2026. **Planning only:** no application, migrations, cloud resources, or authentication settings have been created.

## Components and data flow

```mermaid
flowchart LR
  UI[React and Vite] -->|Sign in| AUTH[Supabase Auth]
  UI -->|Manifest text and access token| API[FastAPI]
  API --> PARSE[Bounded manifest parser]
  PARSE --> REG[npm and PyPI adapters]
  REG --> OSV[Exact-version OSV queries]
  OSV --> DECIDE[Evidence and explanation engine]
  DECIDE --> API
  API -->|Trusted server writes| DB[(Supabase PostgreSQL)]
  API -->|User JWT for owned reads| DB
  API -->|JSON results and exports| UI
  EVAL[Offline evaluation artifacts] -->|Validated import| API
```

Use a single async FastAPI process with bounded concurrency and in-memory public-metadata cache. React is JavaScript/JSX; Antigravity can design the frontend against the API contract later. No LLM API, GPU, task queue, Redis, vector database or paid inference is required. Avoid a Python Supabase SDK initially: httpx can call Auth/Data APIs and avoids an unnecessary dependency tree.

## Inputs and extraction contract

Accept UTF-8 `package.json` or `requirements.txt`, uploaded as a bounded file or pasted text. Proposed limits: 256 KiB per manifest, 100 distinct direct dependencies, 256 characters per normalized name; validate ecosystem-specific limits too. Reject duplicate JSON object keys and malformed manifests with source locations. Never accept archives, repository URLs, executable source, or user-controlled registry URLs in MVP.

For npm read `dependencies`, `devDependencies`, `optionalDependencies` and `peerDependencies`, preserving section and requested spec. Deduplicate network lookups but retain declarations. Recognize scoped names. Resolve `npm:real-name@spec` aliases as registry identities only when unambiguous; flag `file:`, git, URL and workspace sources as unsupported. An alias key is not necessarily the installed registry package. Never run npm, package scripts, a resolver or an installer on uploaded content.

For Python parse supported PEP 508 requirement lines with `packaging.Requirement` and normalize distribution names. Preserve extras, version constraints, environment markers and original line. Handle comments/continuations and validated hash options conservatively; unsupported pip directives must be visible diagnostics. Recognize but do not follow `-r`, `-c`, index options, editable paths, VCS URLs or direct URLs. A requirement specifier parser is not a full pip file parser. Markers stay conditional unless an explicit target environment is selected; do not evaluate them silently against the backend machine. Manifest distribution names must not be remapped through import aliases.

Sources: [Python dependency specifications](https://packaging.python.org/en/latest/specifications/dependency-specifiers/), [pip requirements syntax](https://pip.pypa.io/en/stable/reference/requirements-file-format/).

## Registry and advisory adapters

Only fixed HTTPS public origins: `registry.npmjs.org`, `pypi.org`, `api.osv.dev`, plus configured Supabase project. Encode identifiers as URL segments; reject traversal/control characters. Disable redirects or validate every redirect against a strict origin allowlist. Do not follow metadata repository links or download URLs.

Registry states: `exists`, `not_found_public`, `unknown`, `unsupported`, `invalid`. Only a well-formed package-level 404 from the intended registry, with successful controls/recheck as needed, supports `not_found_public`. It does not prove AI hallucination, safety, maliciousness, or absence from private registries. A version-level 404 is a missing version only after package existence is confirmed. Preserve HTTP status, checked time and response digest. Timeout, TLS/DNS failure, 401/403, 429, 5xx, unexpected HTML, oversized responses and malformed JSON are unknown.

Use `GET https://pypi.org/pypi/{name}/json`, and for pins `/{name}/{version}/json`; npm supports package and version documents. For exact pins prefer small version responses, with a separate package check if needed. Full metadata is optional and capped. Read metadata only. [PyPI API](https://docs.pypi.org/api/json/), [npm registry reference](https://github.com/npm/registry/blob/main/docs/REGISTRY-API.md).

An assessed version must be an exact npm version or Python `==` pin without wildcard (handle `===` conservatively as unsupported for MVP). Ranges, `latest`, wildcards, VCS and unconstrained requirements receive `version_unresolved`; never substitute the current latest release and imply it is installed. Do not attempt transitive resolution. A later lockfile feature can add observed exact versions.

For known versions, OSV receives `{package: {name, ecosystem: "npm" | "PyPI"}, version}`. Handle pagination, withdrawn records and aliases; deduplicate overlapping GHSA/CVE/PYSEC identities. Differentiate ordinary vulnerabilities from credible malicious-package reports, checking source and affected scope rather than relying only on an ID prefix. A historical reported-malicious match may remain relevant even if today's registry lookup is absent; keep both facts. Missing version means advisory coverage incomplete, even if a package-wide warning is available. An empty successful result means **no matching known advisory in the queried source at this time**. [OSV query contract](https://google.github.io/osv.dev/post-v1-query/), [schema](https://ossf.github.io/osv-schema/).

Proposed budgets: five-second request timeout, at most one transient retry with jitter/Retry-After within the scan deadline, 8 concurrent external calls, 60-second overall deadline. Cache success up to 6 hours, confirmed absence up to 5 minutes; keep transient errors separate and very short-lived. Cache key includes ecosystem/name/exact version/source schema; every report exposes evidence age. Cap each metadata response at 5 MiB and total scan I/O; return partial results on budget exhaustion. These are starting limits to measure, not benchmark claims.

## Response and API surface

`POST /api/scans` accepts source type and bounded content with a bearer token; server derives owner. `GET /api/scans` returns paginated owned summaries; `GET /api/scans/{id}` returns owned findings; `DELETE /api/scans/{id}` deletes an owned scan. `GET /api/scans/{id}/report?format=json|csv` exports owned results. `GET /api/evaluations` exposes owned, validated evaluation artifacts. `/health` exposes no secrets.

Each dependency includes declaration/source span, ecosystem/canonical name, requested spec, exact assessed version or null, registry state, version state, advisory state, reported-malicious state, heuristic reasons, evidence completeness, priority, recommendations and evidence records. Evidence includes source/URL/status, UTC timestamp, digest, rule version and cache age. Keep facts as separate fields; a top-level priority is a navigation aid. No `safe: true` field. Proposed priority: credible reported malicious; affected exact version; confirmed missing package/version; heuristic review; insufficient evidence; no detected finding. Multiple findings remain visible regardless of priority.

Exports preserve uncertainty and source attribution. CSV formula-escape untrusted names/text beginning with `=`, `+`, `-`, `@`, tabs or carriage returns. JSON is the canonical report; browser print-to-PDF is sufficient for MVP. Render metadata as escaped text, never HTML. Report downloads are generated on demand; no public storage bucket is needed.

## Supabase authentication and ownership

Use email/password sign-in first, with email verification and allowed redirect URLs configured later. Browser gets only project URL and publishable key; access tokens go to FastAPI through `Authorization: Bearer`. Browser `getSession()` is not a server authorization decision. FastAPI validates signature using the configured project's fixed JWKS URL and an explicit approved algorithm set, issuer, expected audience, expiry/not-before and subject. Cache keys with rotation handling. Never fetch `jku`/issuer from token input. For legacy symmetric signing, use the project's Auth user validation endpoint instead of exposing signing secrets. Reject anonymous sign-in tokens for private history if anonymous sign-ins are ever enabled. [JWT documentation](https://supabase.com/docs/guides/auth/jwts).

All API reads/deletes use the **user JWT + publishable project key** through PostgREST, so RLS applies even if an ID is guessed. Reserve a backend-only secret key for trusted result writes; that role bypasses RLS, so insert/update code must derive ownership from the already validated token and never accept client owner IDs or finding values. Do not use that privileged client for arbitrary history/report reads. A future restricted writer role can narrow this further. No user-controlled SQL or arbitrary RPC endpoints.

## Proposed schema and invariants

| Table | Key columns and purpose | Constraints/indexes |
|---|---|---|
| `public.scans` | `id uuid`, `user_id uuid`, `created_at timestamptz`, `status`, `source_type`, `manifest_sha256`, `scanner_version`, `summary jsonb`, `duration_ms` | PK id; FK user_id → auth.users with delete cascade; UNIQUE(id,user_id); index(user_id,created_at DESC); checked status/source type and nonnegative duration |
| `public.scan_dependencies` | `id uuid`, `scan_id uuid`, `user_id uuid`, ecosystem/name/spec/version and statuses, bounded `declarations jsonb` | Composite FK(scan_id,user_id) → scans(id,user_id) ON DELETE CASCADE; UNIQUE(id,scan_id,user_id); index(scan_id,user_id); checked ecosystem and statuses |
| `public.findings` | `id uuid`, `dependency_id uuid`, `scan_id uuid`, `user_id uuid`, kind/priority/rule, message, evidence JSONB, observed_at | Composite FK(dependency_id,scan_id,user_id) → scan_dependencies(id,scan_id,user_id) ON DELETE CASCADE; index(scan_id,user_id), index(dependency_id); size/schema validation |
| `public.evaluation_runs` | `id uuid`, `user_id uuid`, timestamps, dataset/split hashes, protocol version, task/system, actual counts/metrics, artifact digest | FK user_id; index(user_id,created_at DESC); metrics nullable until measured; server-only writes, provenance required |

Do not persist raw manifests by default; keep only digest and extracted dependency declarations. Avoid storing credentials in dependency URLs. Store no passwords outside Supabase Auth. No profile table is needed for MVP. An optional public-metadata cache belongs in an unexposed private schema; start in memory. Index actual ownership/join predicates; avoid broad JSONB GIN indexes without a query requirement.

Enable RLS on **every exposed table**. Revoke all table privileges from `anon`; `authenticated` gets SELECT on the four tables and DELETE on owned scans only. No INSERT/UPDATE grants for ordinary users: otherwise a user could forge their own scan findings directly through the Data API. Each SELECT policy checks ownership. Browser deletion cascades only through the composite ownership FKs. Trusted backend writes complete a scan atomically, or stage with an explicit incomplete/failed status.

Illustrative policy intent, **not an executed migration**:

```sql
alter table public.scans enable row level security;
revoke all on public.scans from anon, authenticated;
grant select, delete on public.scans to authenticated;
create policy scans_read_own on public.scans for select to authenticated
  using ((select auth.uid()) = user_id);
create policy scans_delete_own on public.scans for delete to authenticated
  using ((select auth.uid()) = user_id);
-- Apply ownership SELECT policies to dependencies, findings and evaluation_runs.
-- Do not grant ordinary users INSERT or UPDATE on computed evidence tables.
```

If future editable user-owned data are added, INSERT needs `WITH CHECK`, UPDATE needs both `USING` and `WITH CHECK` plus SELECT permission. Never trust editable user metadata for authorization. Do not add security-definer functions to solve permissions; revoke PUBLIC function execution for any privileged RPC and use invoker behavior where possible. Exposed views need invoker security. Grants and RLS are distinct controls. [RLS guide](https://supabase.com/docs/guides/database/postgres/row-level-security), [Data API security](https://supabase.com/docs/guides/api/securing-your-api).

Verification after eventual provisioning must cover user A/B cross-read, guessed IDs, child ownership mismatch, anonymous access, forged INSERT/UPDATE, token expiry/wrong issuer, and owner deletion cascade. None of these database checks has run in Phase 1.

## Configuration and operational boundaries

Future browser variables: `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`. Everything prefixed `VITE_` is public. Backend: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, server-only `SUPABASE_SECRET_KEY`, expected issuer/audience, explicit allowed origins and scanner limits. No service-role/secret key in the frontend, examples, logs, reports or Git. Keep placeholder-only `.env.example`; use ignored `.env` locally. Pin SDK versions and commit lockfiles. [Supabase API-key guide](https://supabase.com/docs/guides/getting-started/api-keys), [Vite environment exposure](https://vite.dev/guide/env-and-mode).

Review of the [current changelog](https://supabase.com/changelog.md) found Node 20 support removal and CLI v3 targeting changes relevant to future setup. Node 22 meets the client floor. Inspect installed CLI `--help` before provisioning; do not use remembered v2 flags. Database extension upgrades do not require action for this unprovisioned design. This phase created no project, schema, table, bucket, user or auth configuration.

Apply explicit localhost CORS origins in development; rate-limit scan endpoints and cap retained history. Keep logs free of tokens, raw content and private URLs. Scans disclose dependency names to public registries/OSV; explain this before submission. No suspicious package installation, uploaded-code execution, arbitrary URL fetching, or malware archive processing is needed. For outages, preserve usable partial results and mark missing evidence honestly.
