# Phase 8 administration

Roles live in the trusted `account_access` table. Standard users cannot write that table, job state, attempts/events or audit records. A profile field or JWT user metadata containing `role=admin` has no authority. A disabled account is blocked on private backend requests, progress refresh and worker claim/final publication; queued jobs cancel and running jobs receive cooperative cancellation.

No real account has been promoted automatically. Temporary reserved-domain test accounts were used to verify roles and are removed after testing. The first signup never becomes an administrator.

## Assign an existing account deliberately

Find the intended **confirmed existing account UUID** in your Supabase Auth Users dashboard. Review it locally. Provisioning requires the existing backend service key and an explicit operator confirmation:

```powershell
.\.venv\Scripts\python.exe -m backend.scripts.phase8_admin --user YOUR-EXISTING-ACCOUNT-UUID
```

This first command changes nothing. After checking the UUID, explicitly add `--confirm`:

```powershell
.\.venv\Scripts\python.exe -m backend.scripts.phase8_admin --user YOUR-EXISTING-ACCOUNT-UUID --confirm
```

The service-only RPC validates the current confirmed/enabled account and commits the role plus audit record atomically. There is no public self-promotion endpoint, default administrator password or automatic grant. Do not send the service key or password to another person. Real account privilege changes require your confirmation; the implementation did not need your account UUID to build or test this workflow.

Refresh the application and open `/admin`, or use the Administration button in Background scans. The server checks the current role for every administrative request; hiding a frontend link is not the authorization boundary.

## Dashboard controls

Overview shows actual registered-user counts, users signed in over the last 24 hours, saved reports, job states, worker heartbeat availability, DB/cache/model health and current API process counters. “Signed in during 24 hours” is measurable activity, not an invented concurrent-online-user count. Process counters reset on restart; persistent jobs/attempts/audits do not.

Search Users by an email fragment to retrieve up to 50 matches and aggregate job usage. Enable/disable and role changes open a confirmation drawer before any mutation. Self-disable/self-demotion is rejected to prevent accidental lockout. A concurrent role change is rechecked under the administrative lock.

Jobs shows up to 100 recent operational records, status filtering, sanitized errors and attempts. Cancel is cooperative. Retry is accepted only for eligible failures with unexpired input; if input has expired, the owner must resubmit. Administrators do not automatically receive private reports or raw uploaded source. The Audit section records confirmed administrative mutations and trusted provisioning separately from debugging logs.

Cache invalidation is available to authorized operators through `POST /api/v1/admin/cache/invalidate`. It records an audit event and clears only public intelligence and model-prediction namespaces, never the broker or private history. If Redis is absent, PostgreSQL state and limits remain enforced.

Operational limits are service-only rows in `public.operational_settings`. Review capacity before changing them. Defaults and retention are documented in the architecture guide. Do not expose the service key in browser settings or SQL snippets shared with users.


Cache invalidation first commits a new database generation with its audit event. Before subsequent scans, API and worker processes clear their local intelligence caches and switch public/model namespaces. `redis_physical_cleanup=false` means Redis was absent/unreachable; generation-based logical invalidation still succeeded. Saved historical reports are never recomputed by this operation. Administrator retries also check actual retained input availability before creating a new job.
