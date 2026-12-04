# Phase 7 security verification

See [test results](PHASE_7_TESTING.md) for counts and raw evidence. This is a targeted development audit, not a claim of comprehensive external penetration testing.

## Tested boundaries

- ZIP traversal, absolute and Windows paths, symlinks/special files, duplicate canonical paths, nested archives, malformed archives, compression ratio, byte/file/depth budgets and parser deadlines. Processing uses memory, with no extraction paths or temporary source cleanup needed.
- Windows ZIP normalization originally concealed backslashes before validation. Validation now checks the original archive name, and the hostile-path test passes.
- Python AST and Tree-sitter never execute content; tests include source that would create a file if run. Static/dynamic unresolved expressions, built-ins, local files and ambiguous distributions remain distinct. The Tree-sitter read callback now makes its progress deadline effective; a parent process timeout remains mandatory.
- Strict JSON duplicate keys/non-finite values/nesting; safe YAML with no custom objects, anchors/aliases or duplicate complex keys; malformed TOML and unsupported lock versions produce limitations. Worker OS memory limit was observed as applied.
- Fixed GitHub API origins, strict repository URL/ref validation, no redirects, no clone, commit/tree identification and blob-hash verification. Localhost/metadata-IP/userinfo/port/query/unsafe URL forms are rejected. Missing/private/empty/quota/network/invalid metadata failures are explicit.
- Invalid/unsupported URL references and Yarn non-registry locators are redacted; credential-bearing test literals never appear in graph output. Python static loader URL-shaped literals are also redacted. React treats source, names and metadata as text; no raw HTML renderer was added.
- Existing CSV formula escaping, output redaction, public-origin checks, bounded transports and server-side JWT validation remain covered by the regression suite.
- New APIs reject anonymous calls. Two-account tests deny cross-owner graph/SBOM/comparison/SHAP reads. Live Supabase tests also verify original exports/deletion, anonymous RLS denial, authenticated write denial and backend-only trusted report writes.

## Database inspection

The only Phase 7 schema change extends source-type validation. [Read-only inspection](../research/phase7/database-security-inspection.json) records RLS/policies/validated constraint and trusted RPC execution privileges. [Security advisors](../research/phase7/database-security-advisors.json) reported one existing warning: **leaked-password protection disabled**. No new exposed-table RLS warning was reported. No paid setting, reset, destructive migration or real user data change was performed.

Temporary reserved-domain accounts are solely verification fixtures; they are removed after browser testing. Confirmation/reset email delivery is not tested with these accounts. Access JWTs may remain valid until expiry after local logout, as in the prior architecture; refresh-session sign-out and client cache removal are verified.

## Resource and privacy limits

Global HTTP admission, bounded request-body buffering, two active project slots, per-minute scan admission, shared network concurrency, timeouts, cache bytes, input files and graph limits constrain work. This is local development protection, not a distributed abuse-control deployment. The Windows parser job enforces process memory; another platform must inspect `worker_memory_limit_applied` before claiming equivalent enforcement.

Source bodies are not stored in reports or sent to AI APIs. The report retains normalized import evidence, relative paths and file hashes. Dependency identifiers and versions are disclosed to npm/PyPI/OSV as stated in the UI. The user must avoid submitting sensitive identifiers they do not want those services to observe.

Model artifacts and frozen data are compared byte-for-byte by SHA256 with the pre-Phase-7 archive. [Integrity evidence](../research/phase7/preserved-artifacts.json) covers 25 files. Final checkpoint creation excludes environment credentials, fixture passwords, dependency trees, logs and virtual environments.
