# Phase 2 security design

This is a local, metadata-only research scanner. Its goal is to inspect declarations without installing or executing the software named in them. The implemented controls below are distinct from future Supabase authentication and production hardening.

## Trust boundaries

Untrusted inputs include manifest text, manual names/specs, uploaded filenames, registry metadata, advisory text and CSV fields. The API never treats these as commands, imports, templates, executable code, filesystem paths or service endpoints. It never extracts archives or loads pickle/model files. Only the reviewed project runtime dependencies were installed inside the root `.venv`; packages merely named in scans were not installed.

The transport accepts only HTTPS `registry.npmjs.org`, `pypi.org` and `api.osv.dev`, port 443, with no URL username/password. Package names are validated before constructing encoded URL segments. Dependency sources, repository links, advisory links, npm tarball links, Python distributions and nested requirement includes are never fetched. Redirects are blocked; HTTPX's environment-proxy trust is disabled and normal TLS verification remains enabled. Endpoint hosts cannot be configured by API callers. The local smoke script calls only the fixed localhost API.

## Local-only access boundary

The documented command binds to `127.0.0.1`, disables forwarded-proxy headers, and uses one worker. Middleware additionally requires an actual loopback peer and a loopback Host. Explicit allowed frontend origins are checked before application handlers; same-origin API documentation requests are accepted. Unexpected browser origins and remote/DNS-rebinding-style Hosts are rejected. CORS uses no credentials, wildcard origins or arbitrary headers.

These controls do **not** authenticate a local user, protect against a compromised local process, or make a reverse-proxied/public deployment acceptable. There is no fake production authentication or client-chosen identity header. Reports are local process artifacts; UUIDs are identifiers, not authorization. There is no listing endpoint or durable account history. Public hosting, tunnels, proxying and multiple workers are unsupported until real authentication/ownership persistence is implemented.

## Resource limits

| Control | Default |
|---|---:|
| Raw request body | 1 MiB, checked both by Content-Length and actual streamed bytes |
| Manifest | 256 KiB UTF-8 |
| Declarations before deduplication | 100 |
| Body read deadline | 10 seconds |
| Upstream attempt deadline | 5 seconds, including queue wait/body streaming |
| Transient retries | 1, bounded jitter/backoff |
| Upstream concurrency | 8 shared calls |
| Concurrent scans / scan submissions | 4 / 30 per minute per process |
| Complete scan deadline | 60 seconds |
| Upstream response / scan body budget | 5 MiB / 32 MiB |
| Metadata cache | 128 entries and 32 MiB, up to 6 hours |
| Local report cache | 128 entries and 32 MiB, up to 30 minutes |

Settings are validated and bounded. Compressed request bodies are rejected. Byte budgets apply to received/decompressed response chunks. Oversized npm history falls back to smaller version metadata rather than increasing the cap; missing fields remain unavailable. An overall deadline cancels outstanding tasks, retains completed facts, and reports partial coverage. Cache expiry/eviction can shorten report availability. Upstream 429 respects bounded Retry-After; a long delay returns rate-limited rather than retrying early.

## Evidence and classification integrity

Timeout, TLS/network failure, rate limiting, blocked redirects, malformed JSON, oversized metadata and failed absence controls cannot become confirmed package absence. Absence needs two public-registry 404s plus a fresh matching control. A missing version is distinct from a missing package. Public registry existence never proves safety.

Only an explicit exact declared version receives OSV version-specific findings. Ranges/tags/markers are not silently resolved or interpreted as an installed inventory. Removed versions may still have historical advisory evidence. Advisory matching retains source IDs, affected scope, evidence timestamps and limitations; withdrawn records are excluded and overlapping aliases merged. Reported maliciousness needs upstream provenance. No report is a guarantee against unknown malware or missing advisories.

Heuristic scores are configurable, transparent and separate from advisory verdicts. Missing required metadata yields null rather than a misleading zero; no surrogate download or maintainer-account data is invented. See [all scoring rules](BACKEND_IMPLEMENTATION.md#heuristic-scoring-rules-metadata-rules-1). A metadata index of zero cannot clear other unresolved checks.

## Privacy, logs and exports

Raw manifests are kept in request memory for parsing/hashing and are not saved as report content. Reports retain extracted declarations; unsupported URL/path/include strings are redacted because they may contain credentials. API validation errors omit submitted values; internal exceptions return sanitized messages. Structured logs record event/type, request/scan IDs, counts/status/duration, not request bodies, packages, tokens or upstream exception text.

Reports and API responses use no-store and nosniff headers where the middleware processes the response. JSON is the canonical export. CSV escapes every field that begins with formula/control prefixes, including whitespace-hidden formulas; standard CSV quoting also applies. Metadata display links reject credential-bearing URLs and strip query/fragment tokens; these links are never followed by the scanner. The frontend must render all untrusted text escaped, and must not use `innerHTML`.

Dependency names and exact requested versions are disclosed to the chosen public registry and OSV during a scan. Private/internal dependency names should not be submitted without considering that disclosure. This local tool does not offer encrypted storage, account isolation or enterprise data handling. User downloads may contain project dependency information; root example report output files are ignored by Git.

## Supply-chain and credential handling

Direct and transitive installed versions are pinned in `backend/requirements.lock.txt`; installation used `--only-binary=:all:` in the existing project `.venv`. No suspicious repository scripts, dependency install hooks, malware archives, third-party pickle files, ML libraries or frontend scaffolding were run. Metadata APIs and documentation are accessed as data. Pinning and `pip check` establish reproducibility/dependency consistency, not proof that the scanner's own dependencies have no vulnerabilities; a formal runtime dependency security audit is a later hardening step.

No credentials are required for the local scanner. `.env` files, credentials, keys, caches, archives and private reports are ignored. `.env.example` contains placeholders/settings only. No Supabase secret or publishable key was fetched, and no cloud project/table/auth resource was created. The future history protocol is deliberately disconnected.

## Verification and limitations

Deterministic tests cover fixed-origin rejection, redirect handling, invalid names, unsupported references, response/input budgets, cache eviction, concurrency, rate limits, timeouts, origin/Host/peer checks, formula injection, sanitized errors and partial evidence. See [actual test results](TESTING_REPORT.md). Live checks verify metadata flows; they are not a penetration test or malicious-package detection benchmark. Browser rendering and multi-user authorization are not tested because they are not implemented.

Next security milestone: real token validation and owner-authorized persistence before any shared/public deployment, followed by isolation/abuse tests and a runtime dependency audit. Until then, keep the service on loopback and do not represent local reports as private authenticated history.
