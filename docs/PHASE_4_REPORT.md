# DepTrust AI — Phase 4 implementation and verification

Completed locally on **4 December 2026 (Asia/Kolkata)** against the intended Supabase project `kwkyzvpiuqieoyxiinxe`. Backend and frontend application version: **0.4.0**. The unchanged scanner core retains report/rule format version 0.2.0.

## 1. Completed features

Supabase email/password registration, verification/resend, login, forgot/reset password, session restoration, protected routes, logout, profile/preferences and password change replace the authentication placeholder. The Phase 3.5 design, Three.js scene, themes, animations, evidence explanations, all four scan modes and JSON/CSV exports remain.

Completed scans now attempt automatic trusted persistence. Private history survives reload, sign-in and backend restart; supports package-name search, source/finding filters, pagination, original report details, owned downloads and deletion. Historical results retain their original timestamps and explicitly say opening them is not fresh verification. Idempotent writes do not create duplicate reports. Save failures return usable evidence marked unsaved, a recovery deadline and a retry action.

The dashboard uses server-computed saved-account statistics: total scans/dependencies/declarations, registered/missing/vulnerable/reported-malicious/suspicious/uncertain packages, source/category charts and recent activity. Opening a historical report does not inflate totals. Research evaluation remains pending and separate. No ML/SHAP work, dataset download or scanned dependency installation was performed.

## 2. Created and modified files

| Area | Principal files |
|---|---|
| Backend identity and persistence, new | `backend/app/auth.py`, `database.py`, `private_scans.py` |
| Backend integration, modified | `main.py`, `config.py`, `models.py`, `__init__.py`, `backend/requirements.txt`, `requirements.lock.txt` |
| Database, new | `supabase/config.jsonc`, `supabase/migrations/20261203225750_phase4_identity_and_verified_reports.sql`, `20261203234500_restrict_automatic_rls_helper.sql` |
| Frontend identity, new | `frontend/src/auth/supabase.js`, `context/AuthContext.jsx`, `hooks/useAuth.js`, `components/auth/ProtectedRoute.jsx`, `AccountMenu.jsx`, `pages/AuthPage.jsx`, `AuthCallbackPage.jsx`, `AccountPage.jsx` |
| Frontend persistence, new | `frontend/src/api/account.js`, `hooks/useAccountQueries.js` |
| Frontend integration, modified | `App.jsx`, API client, context store/scan session, scan mutations, public/app headers, dashboard, history, results and settings pages |
| Tests, new | `backend/tests/fakes.py`, `test_auth_database.py`, `backend/scripts/phase4_live.py`, `frontend/src/tests/authSession.test.jsx`, `frontend/e2e/phase4.spec.js`, `playwright.config.js` |
| Existing verification/config, modified | Backend conftest/security/live tests, frontend truthfulness tests, Vite/ESLint config, package manifests/lock, `.gitignore`, root/frontend environment examples |
| Documentation | This report, `SUPABASE_SETUP.md`, `DATABASE_SCHEMA.md`, `AUTHENTICATION_FLOW.md`, `SECURITY_POLICIES.md`, `API_CONTRACT.md`, generated `openapi.json`, root/backend/frontend READMEs |

The old `AuthPreviewPage.jsx` was replaced. Real root `.env` and `frontend/.env.local` are ignored local configuration, not source artifacts. Temporary account credentials were removed after verification. Existing Git state contains untracked project files and no prior committed baseline; no commit, push or unrelated-project change was made. Historical phase reports remain intact.

## 3. Database schema and applied migrations

`profiles` holds only owned display name/preferences. `scan_reports` holds one immutable canonical JSONB snapshot, owner FK, original and saved timestamps and generated query fields. Read-only security-invoker views project dependencies, independent findings and vulnerabilities without duplicating writable evidence. Appropriate constraints, owner/time/source indexes and cascading Auth FKs are installed. Raw uploaded files, passwords and tokens are not stored.

Both migrations were applied through the authorized Supabase CLI 3.5.0. A subsequent remote dry run returned **up to date, no pending migrations**. The second migration removes client execution of a pre-existing Supabase automatic-RLS helper; it preserves the event trigger. See [schema](DATABASE_SCHEMA.md).

## 4. Authentication implementation

Supabase JS 2.120.0 manages persistent/refreshing browser sessions and PKCE email links. The provider validates confirmed nonanonymous identity before private rendering, discards stale asynchronous responses and clears private query/report memory on logout/account changes. Callback return URLs are internal and allowlisted. Passwords go directly to Supabase; profile edits go through owned backend APIs. Password change reauthenticates the current password.

FastAPI uses PyJWT 2.15.1 with cryptography to validate fixed-project EC/RSA JWT signatures, required claims and authenticated identity, then checks the actual account through Auth. The live project has EC signing. Symmetric-token compatibility delegates verification to Auth without configuring a legacy key. Missing, invalid and expired tokens receive 401; unverified identities 403; service unavailability 503. See [flow](AUTHENTICATION_FLOW.md).

## 5. Security policies

RLS is enabled on both exposed tables. Ordinary users can read/delete their reports and edit only their own allowlisted profile fields. No client INSERT/UPDATE privilege exists on report evidence; the trusted writer RPC is service-role-only and invoker-based. Reads/statistics/profile/deletion use each caller's JWT, preserving database RLS even behind the API. All application RPCs are SECURITY INVOKER. Anonymous private-data access is denied. Other-owner and absent report IDs return the same 404.

Existing local CORS/Host/peer boundaries, bounded scanner rate/concurrency/input/upstream controls and safe CSV/download behavior remain. Secret scanning found the actual backend secret absent from all Git-eligible text and production frontend assets. Keys, logs, build output and browser/test auth state are ignored. Security advisors now report only **leaked-password protection disabled**; the publicly executable helper warnings were resolved. See [policies](SECURITY_POLICIES.md).

## 6. Actual test results

| Verification | Result | External systems and limits |
|---|---|---|
| Backend full default pytest suite | **122 passed, 3 deselected** | Deterministic mocked upstream/Auth/storage; includes 18 new crypto/authorization/persistence tests |
| Public registry/OSV opt-in pytest suite | **3 passed** | Real npm, PyPI and OSV; identity/history are test fixtures, not live RLS |
| Frontend Vitest | **30 passed across 4 files** | Includes 15 new auth/session/form/redirect tests with mocked SDK responses |
| Live Supabase + scanner integration | **10 outcome groups passed** | Two real temporary accounts; real Auth, Postgres/RLS, registries and OSV; all four scanner modes |
| Edge Playwright | **5 passed** | Real UI → API → Supabase; local dev servers; no request mocking |
| ESLint | **Passed, no diagnostics** | Frontend components and browser tests |
| Python compile and pip dependency check | **Passed** | Existing isolated Python environment |
| Remote migration dry run | **Up to date** | Intended project only |

Live Supabase evidence: [phase4-live.json](test-results/phase4-live.json). It verifies unconfirmed-login denial, two confirmed logins, four-mode persistence, bidirectional cross-user read/download/delete denial, own profile/history/search/filter/statistics, idempotent retries, direct RLS on all finding views, cross-profile update isolation, anonymous denial, client evidence-forgery denial, owned exports/deletion, logout and persistence through a new backend app instance with unchanged timestamps. The restart check constructs a fresh application with an empty local report cache against the same database; it is not an OS reboot.

Browser evidence: [phase4-browser.json](test-results/phase4-browser.json). It verifies protected navigation, login, reload restoration, historical evidence, JSON download, a new real scan, saved retrieval after reload, deletion, profile reload, logout/storage clearing and real password change/relogin/restoration. Authenticated dashboard/scanner/history/account/settings pages fit **390, 768 and 1440px** widths. Screenshots: [mobile](test-results/phase4-settings-390.png), [tablet](test-results/phase4-settings-768.png), [desktop](test-results/phase4-settings-1440.png). No browser runtime errors occurred in the full-flow test.

Two generated reserved-domain account pairs were used across verification runs; each pair and its cascading test data was cleaned up. No fixture credentials remain. Email delivery was **not** tested: fixtures were administratively confirmed without sending mail. Registration/recovery/reset forms are automated SDK integration tests; real inbox confirmation/recovery round trips remain manual verification. Functional checks do not establish scientific model accuracy or replace a formal security audit.

## 7. Production build

`npm run build` succeeded with Vite 8.4.1. Latest build: **1.03 seconds**, 3,464 transformed modules. Main JS: **368.10 kB / 105.08 kB gzip**; stylesheet: **44.24 kB / 8.84 kB gzip**. Existing lazy Three.js vendor chunk: **540.19 kB / 133.71 kB gzip**, which retains the nonfatal >500 kB chunk warning. Pages/charts/Three remain split. This verifies bundle generation, not a public deployment or full production-browser certification.

## 8. Required manual configuration

Local keys, CLI authorization, migrations and localhost Auth redirects are already configured. No further credentials need to be shared in conversation. For real-user email flows, configure/verify SMTP sender, check email templates and complete registration/forgot/reset with a real inbox. Supabase default email recipient/rate restrictions may prevent delivery until configured. Review the plan-dependent leaked-password setting and enforce the desired password minimum server-side; the application new-password UI currently requires 12 characters. See exact commands and links in [setup](SUPABASE_SETUP.md).

## 9. Remaining limitations

No implementation blocker remains for the configured local authenticated scanner/history. SMTP/inbox round trips and public hosting are not verified. Access JWTs already issued can remain valid until expiry after refresh-session logout; browser private state is cleared immediately. SPA sessions use browser storage and depend on continued XSS protection. Rate limits/cache/recovery are per-process and single-worker. Large histories may need measured search indexes/rollups/cursor pagination and account storage quotas. Historical metadata ages; start a new scan to recheck. The supported scanner still analyzes direct declarations rather than executing/installing packages or claiming transitive closure.

## 10. Exact application commands

Terminal 1 at the repository root:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

Terminal 2 at the repository root:

```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173`. Do not start duplicate servers if these ports are already serving this workspace. For installation, migration reproduction and opt-in verification commands, use [Supabase setup](SUPABASE_SETUP.md).
