# Database schema — Phase 4

Migrations:

- `supabase/migrations/20261203225750_phase4_identity_and_verified_reports.sql`
- `supabase/migrations/20261203234500_restrict_automatic_rls_helper.sql`

Applied to `kwkyzvpiuqieoyxiinxe`. SQL is authoritative; the design stores one canonical immutable report rather than copying evidence into several writable tables.

| Relation | Purpose | Ownership and integrity |
|---|---|---|
| `auth.users` | Supabase-managed identity/passwords | Application does not manage credentials |
| `public.profiles` | Display name and bounded display preferences | `user_id` UUID primary/FK to Auth; cascading deletion; UTC created/updated timestamps; name length and preference constraints |
| `public.scan_reports` | Canonical backend-generated JSONB snapshots | UUID primary key, owner FK, original `scanned_at`, server `saved_at`, size/type/nonnegative summary constraints; owner immutable |
| `public.scan_dependencies` | Read-only projection of report dependencies | Security-invoker view inherits source RLS |
| `public.dependency_findings` | Read-only projection of independent explanations | Security-invoker view inherits source RLS |
| `public.vulnerability_findings` | Read-only projection of source advisory evidence | Security-invoker view inherits source RLS |

Both exposed base tables have RLS enabled. Views cannot have table RLS policies; each explicitly sets `security_invoker=true` and has SELECT-only grants. Each projection carries `user_id` and scan identity for ownership-aware queries. Auth deletion cascades the underlying profile/reports; derived findings need no independent cleanup.

`scan_reports` generates source, strategy, summary, duration, partial failure, vulnerability/malicious/missing counts and package-name search text from its snapshot. Indexed access paths are owner/time/UUID, owner/source/time, and a partial owner/time index for vulnerable reports. Scan IDs are stable UUIDs. Repeated trusted writes are accepted only for the exact same owner and snapshot; changing an existing snapshot raises a conflict. Raw uploads, complete source files, tokens and passwords are not stored. The report retains necessary parsed dependency declaration context and its source digest, as in the existing scanner.

The 16 MiB snapshot cap bounds a record but is not a total account quota. Package-name substring search uses bounded input and an owner predicate; it is suitable for the current small project. Larger histories may need cursor pagination, a measured search index and aggregate rollups. Current dashboard calculations expand owned snapshots; operational counts are not research evaluation metrics.

| Function | Role allowed | Behavior |
|---|---|---|
| `store_verified_scan(uuid,jsonb)` | `service_role` only | Atomic immutable insert/idempotent retry, owner existence and report constraints |
| `update_my_profile(text,jsonb)` | `authenticated` | Writes only the caller's allowed profile fields |
| `my_scan_statistics()` | `authenticated` | Computes caller-owned saved-scan/dependency/category/ecosystem counts |
| `deptrust_private.package_search_text(jsonb)` | Backend writer only | Immutable package-name search helper, not exposed by Data API |

All application RPCs are SECURITY INVOKER with fixed search paths and explicit grants/revokes. The profile timestamp trigger is invoker too. The second migration revokes client execution of the pre-existing Supabase SECURITY DEFINER event-trigger helper `rls_auto_enable()` while preserving its automatic RLS behavior. No application SECURITY DEFINER bypass is introduced.

See [security policies](SECURITY_POLICIES.md) for the role matrix and [API contract](API_CONTRACT.md) for response fields.
