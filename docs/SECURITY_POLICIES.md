# Security policies — Phase 4

The database owner is derived from verified identity, never from a request-body user ID. Report IDs are identifiers, not access credentials. Every scan/history/profile/dashboard/export/delete/save-retry API requires a confirmed Supabase account; only health and API documentation are public within the local network boundary.

| Role | Profiles | Reports | Finding views | RPC |
|---|---|---|---|---|
| Anonymous | None | None | None | None |
| Authenticated owner | SELECT; INSERT allowed profile fields; UPDATE name/preferences | SELECT, DELETE | SELECT | Own profile update and statistics |
| Different authenticated user | RLS excludes another owner's rows | RLS excludes another owner's rows | Inherited RLS excludes rows | Functions run with caller's RLS |
| Backend writer | No application profile grant | SELECT/INSERT for immutable writes | No required grant | `store_verified_scan` only |

`service_role` is privileged in Supabase; keep its modern secret backend-only. The application's history reads/deletes/profile/statistics always use the caller JWT and publishable key. Only verified scanner persistence uses the secret `apikey`. It is not used as a bearer token. Client grants and RLS independently prevent fabricated evidence INSERT/UPDATE, including attempts through the write RPC. Views are read-only security-invoker projections. No report-edit endpoint exists, and retry accepts an ID with no report body. A failed persistence attempt retains only an owner-keyed bounded temporary report, clearly marked unsaved. Successful snapshots do not expire with this recovery cache.

Existing scanner protections remain: fixed npm/PyPI/OSV destinations; no dependency execution or installation; no arbitrary fetch URLs; dependency/body/upstream byte and concurrency limits; exact-version scope; escaped/formula-safe CSV; safe filenames; plain-text evidence rendering; no raw upload storage; sanitized errors. New display preference fields are allowlisted, account IDs cannot be mass-assigned, and package-name history filters are bounded and validated. Reads return the same 404 for nonexistent and other-account report IDs.

The existing loopback Host/peer/Origin checks remain in addition to authentication. CORS allows only the two explicit port-5173 loopback origins, GET/POST/PATCH/DELETE, Content-Type and Authorization, with no cookie credential mode. The API client refuses remote override destinations before obtaining/sending a bearer token. Scan rate/concurrency limits remain process-local; Supabase provides its own Auth limits. These are adequate for the current single-worker local application and require review before a public multiworker deployment.

Root `.env`, frontend `.env.local`, cloud CLI state, test credentials, generated builds and logs are ignored. Keys are represented as secret types in Python settings with input hiding. Requests log method/status/duration/request ID rather than credentials or query/body data. Never commit browser storage state or enable traces containing live auth credentials. Rotate keys if exposed outside these controls.

Live testing used two separate accounts, four real scanner inputs and direct Supabase Data API requests: cross-owner report retrieval/JSON/CSV/delete returned 404; direct cross-owner view reads returned empty rows; anonymous reads and client report INSERT/UPDATE/write-RPC attempts were rejected. Mocked tests additionally cover wrong signature claims, expired tokens, anonymous/unverified identities and owner-only failed-save recovery. These are functional security tests, not a formal penetration test.

After the follow-up migration, security advisors reported only **leaked password protection disabled**. The pre-existing publicly executable RLS helper warnings were resolved by revoking client execution. See [setup](SUPABASE_SETUP.md) for the remaining plan-dependent Auth setting and SMTP requirements. No RLS or evidence integrity rule was weakened to complete integration.
