# Phase 12.1 — Google sign-in and sign-up

Date: **6 December 2026 (Asia/Kolkata)**. Base: `41a5f20`, tag `phase12-completed`.

**Status: integration implemented; automated checks pass; genuine Google account authentication awaits the user's manual browser interaction.** Do not interpret an enabled provider, a Google redirect or mocked callback tests as a successful Google login. The `phase12-1-completed` tag and final recovery archive are reserved for successful final verification.

## Existing authentication audit

- `frontend/src/auth/supabase.js` uses the fixed existing Supabase project and its public publishable key. The singleton keeps `flowType: 'pkce'`, persistent sessions, automatic refresh and explicit callback exchange (`detectSessionInUrl: false`).
- `AuthContext.jsx` validates each restored/changed session using Supabase `getUser(access_token)`, requires the matching confirmed non-anonymous user, and clears private query caches when identities change or sign out. No provider-specific authorization exception was added.
- Login, registration, recovery and reset share `AuthPage.jsx`. `/auth/callback` was already present and coalesces one-use code exchanges across React StrictMode.
- `ProtectedRoute` waits for session restoration and redirects unauthenticated users to login.
- The backend verifies the intended project's issuer/audience/signature and actual Supabase Auth user. Ownership uses that user's UUID, not Google claims or email matching.
- Existing profile reads support a default empty profile; the existing `update_my_profile` RPC creates/updates an owned profile on save. No new auth.users trigger or migration is needed for Google. Existing reports and job RLS use `auth.uid()` and owned user IDs; no RLS changes were made.

## Implementation

Login and registration now share a **Continue with Google** button calling the existing SDK's `signInWithOAuth({ provider: 'google', options: ... })`. It requests only `openid email profile`, asks for account selection with `prompt: 'select_account'`, and uses the exact existing same-origin `/auth/callback` URL. Google returns to Overview by default. No provider access/offline scopes, manual account linking, secret, second auth SDK, token logger or backend authentication bypass was introduced.

The button uses Google's unmodified multicolour SVG paths from its official branding configurator, with the configurator's light/dark colours, dimensions and font fallback. It has a restrained shadow hover, keyboard focus indicator, accessible loading status, disabled/busy state, a synchronous duplicate-request guard and **or continue with email** divider. Browser `pageshow` releases the Google guard if the user returns from the chooser using Back. Concurrent email actions are blocked while a request is pending. Email/password forms, confirmation and recovery remain available.

The callback now handles provider cancellation/errors from query strings or fragments, strips callback codes and fragments from the address bar, and displays fixed messages rather than raw provider diagnostics. PKCE exchange remains SDK-managed. Missing/expired links and network failures have an explicit return to sign in. The existing redirect helper was hardened against control characters, external origins, encoded slash/backslash paths and normalized auth loops. Password recovery's `/reset-password` destination remains supported.

No changes were made to AuthContext validation, backend JWT handling, database ownership/RLS, account records, scanners, registry/OSV logic, ML/SHAP, graphs, dashboard, landing page or Docker architecture. Only the affected frontend service is rebuilt.

## Configuration requirements

The user configured Google in the hosted Supabase dashboard. A read-only call to Supabase's public Auth settings independently confirmed `google: true` and `email: true`; [provider evidence](test-results/phase12-1-provider.json). This does not inspect or expose the Google secret or prove it is accepted at token exchange.

| Setting | Required value |
| --- | --- |
| Google Cloud project / web client | `deptrust-ai` / DepTrust AI Web Client |
| Google JavaScript origin | `http://localhost:5173` |
| Google Authorized redirect URI | `https://kwkyzvpiuqieoyxiinxe.supabase.co/auth/v1/callback` |
| Supabase Site URL | `http://localhost:5173` |
| Supabase allowed app callback | `http://localhost:5173/auth/callback` and existing configured recovery callbacks |
| Google secret | Managed only in Supabase; never requested, logged, copied or committed |

The Google callback is the hosted Supabase endpoint, while the app callback exchanges the returned PKCE code. A Google consent app in Testing can restrict eligible users. No dashboard configuration, nonce checking, redirect allowlist or provider secret was changed by this implementation.

## Verification and remaining manual gate

Focused checks cover SDK call arguments, both auth pages, pending/duplicate/error behaviour, browser Back, callback cancellation, URL scrubbing, safe destinations, recovery routing, session validation/cache isolation/logout, and SDK PKCE/code-exchange coalescing. Existing backend auth regressions cover cryptographic validation and owner-scoped resources. Browser checks use the actual Docker frontend and actual hosted Supabase provider redirect; Google credentials are never entered automatically.

| Check | Actual result |
| --- | --- |
| Frontend auth regressions | **38 tests passed** across `googleAuth.test.jsx`, `authSession.test.jsx`, `authCodeExchange.test.js`, using `--maxWorkers=2` |
| Backend auth regressions | **18 passed**; [JUnit evidence](test-results/phase12-1-auth-backend.xml) |
| Real browser | **2 passed**; desktop/mobile login/register, dark/light layouts, zero page errors in local UI check, cancellation, protected route and actual Google handoff; [evidence](test-results/phase12-1-google-browser.json) |
| Provider redirect | Google enabled, PKCE `s256`, correct app callback and hosted Google callback, `select_account`, identity scopes only; [sanitized handoff](test-results/phase12-1-google-handoff.json). No full OAuth URL/state/tokens recorded |
| Frontend static/build | ESLint and production Vite build pass; existing dependency directive/chunk-size notices remain nonfatal |
| Frozen models | **36/36 unchanged**, compared with the complete Phase 9.1 baseline; [proof](test-results/phase12-1-model-integrity.json) |

One existing registration test initially exceeded its five-second timeout during concurrent Docker build activity. The focused suite passed after the build, without raising test timeouts. The final run includes an additional email/password fallback regression. Only auth-related tests were run; the full Phase 12 suite was not repeated. The React component review checked hook/event cleanup, synchronous request guards, stable SDK reuse, keyboard accessibility, local logo assets and reduced-motion behaviour.

Bounded test, lint and build output: [phase12-1-checks.txt](test-results/phase12-1-checks.txt). The affected frontend has been rebuilt with `docker compose --env-file infra/.env up -d --no-deps --build frontend`; the existing backend, worker, Redis and monitoring services were not rebuilt. The integration is saved as a reviewable implementation checkpoint while the requested manual Google verification remains pending.

Genuine first-time Google registration, returning login, successful code exchange, Google-session refresh, logout and Google-account report isolation must be checked with real Google account interaction. Automated tests use explicitly labelled fixture identities for those internal regressions; they do not certify Google's end-to-end login. Exact manual steps and configuration troubleshooting are in [DEMO_GUIDE.md](DEMO_GUIDE.md#google-authentication-phase-121).

After manual confirmation, update this report with actual outcomes and limitations, save a clean checkpoint tagged `phase12-1-completed`, and verify its recovery archive. Until then the Phase 12 checkpoint remains the last completed checkpoint. No deployment or Phase 13 work is authorized by this phase.

## Official references reviewed before implementation

- [Supabase Google OAuth guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-google): browser SDK flow, PKCE callback and required Google configuration.
- [Supabase identity linking](https://supabase.com/docs/guides/auth/auth-identity-linking): leave supported automatic linking to Supabase; no manual merging by email.
- [Supabase changelog](https://supabase.com/changelog.md): reviewed current entries; no SDK upgrade was required.
- [Google branding guidelines and HTML configurator](https://developers.google.com/identity/branding-guidelines): official logo/button source, label, colours, sizing and fallback typography. No Google brand verification is claimed.
