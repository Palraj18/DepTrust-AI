# Supabase setup — Phase 4

Use only project **DepTrust-AI**, reference `kwkyzvpiuqieoyxiinxe`, PostgreSQL 17, Sydney Free plan. The existing CLI session is authorized. Supabase MCP was discovered but could not access this project; the supported CLI workflow was used instead. No other project was modified.

## Local configuration

The ignored root `.env` and `frontend/.env.local` already exist and were filled locally by the project owner. For a fresh checkout, copy `.env.example` to `.env` and `frontend/.env.example` to `frontend/.env.local` without overwriting existing files.

| File | Variable | Value |
|---|---|---|
| `.env` | `DEPTRUST_SUPABASE_URL` | `https://kwkyzvpiuqieoyxiinxe.supabase.co` |
| `.env` | `DEPTRUST_SUPABASE_PUBLISHABLE_KEY` | Modern `sb_publishable_…` key from the project's API Keys page |
| `.env` | `DEPTRUST_SUPABASE_SECRET_KEY` | Modern `sb_secret_…` key, backend only |
| `frontend/.env.local` | `VITE_SUPABASE_URL` | Same project URL |
| `frontend/.env.local` | `VITE_SUPABASE_PUBLISHABLE_KEY` | Same publishable key |
| `frontend/.env.local` | `VITE_API_BASE_URL` | Empty for the local Vite proxy |

The secret key is necessary because signed-in clients cannot insert or update verified evidence. Only the trusted FastAPI writer invokes the restricted persistence RPC. Browser reads do not use this secret. Do not put it in any `VITE_` variable. Modern API keys are not JWTs and must not be sent as bearer tokens. No database password, legacy key or JWT signing secret is required by this application.

## Migrations and Auth configuration

Run in PowerShell from the repository root:

```powershell
npx --yes supabase@3.5.0 login
npx --yes supabase@3.5.0 projects list
npx --yes supabase@3.5.0 config validate
npx --yes supabase@3.5.0 db push --remote=kwkyzvpiuqieoyxiinxe --skip-vault --dry-run
npx --yes supabase@3.5.0 db push --remote=kwkyzvpiuqieoyxiinxe --skip-vault --yes
npx --yes supabase@3.5.0 config diff --remote=kwkyzvpiuqieoyxiinxe
npx --yes supabase@3.5.0 config push --remote=kwkyzvpiuqieoyxiinxe --yes
```

Both versioned migrations have already been applied. `config.jsonc` declares only the relevant settings; undeclared remote properties were preserved. Email/password sign-up and email confirmation are enabled. Site URL is `http://localhost:5173`. Exact additional redirect URLs are `/auth/callback` and `/auth/callback?next=/reset-password` at each of `http://localhost:5173` and `http://127.0.0.1:5173`. Start and finish PKCE email flows in the same browser and origin; `localhost` and `127.0.0.1` have separate browser storage.

## Run the application

Use the existing Python 3.11 virtual environment. Terminal 1, repository root:

```powershell
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r backend/requirements.lock.txt
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

Terminal 2, repository root:

```powershell
cd frontend
npm ci
npm run dev
```

Open `http://localhost:5173`, create an account, open its verification email in this browser, then sign in. The reset email also returns through `/auth/callback`. Restart Vite after editing environment files. Rebuild the frontend if its publishable key changes.

## Email and production requirements

No real inbox delivery was tested: the live test accounts used reserved domains and were administratively confirmed. Supabase's default mail service has recipient and rate restrictions. Before inviting real users, configure a verified custom SMTP sender in Supabase Auth, check confirmation/recovery templates, and perform the verification/reset steps with a real inbox. See [official SMTP guidance](https://supabase.com/docs/guides/auth/auth-smtp).

The security advisor's remaining warning is disabled leaked-password protection. This feature is plan-dependent; it was not enabled or billed as part of this Free-plan task. Review [official password security](https://supabase.com/docs/guides/auth/password-security) before production. The UI enforces 12-character new passwords; configure a matching server-side password policy in Supabase before public use.

No public deployment was performed. Production requires an HTTPS frontend Site URL and exact callback allowlist, SPA fallback routing, HTTPS backend and explicit CORS origins, and a reviewed replacement for the current loopback-only backend/API-target restrictions. The current deployment boundary intentionally remains localhost. Keep secrets in the hosting provider's backend environment, use appropriate persistent rate limiting, and never add broad wildcard Auth redirects to make email links work.

## Opt-in live verification

```powershell
.\.venv\Scripts\python.exe -m backend.scripts.phase4_live
cd frontend
$env:DEPTRUST_LIVE_BROWSER='1'
npx playwright test
cd ..
.\.venv\Scripts\python.exe -m backend.scripts.phase4_live --cleanup
```

The script creates two temporary reserved-domain accounts using the backend secret and writes credentials only to an ignored local fixture. Browser checks need local servers and installed Microsoft Edge. Reports omit credentials; trace/video capture is disabled. Cleanup deletes only those fixture accounts and their cascading records. Normal tests require neither cloud keys nor these accounts.

Official implementation references checked on 4 December 2026: [changelog](https://supabase.com/changelog), [modern API keys](https://supabase.com/docs/guides/api/api-keys), [JWT verification](https://supabase.com/docs/guides/auth/jwts), [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow), [RLS and security-invoker views](https://supabase.com/docs/guides/database/postgres/row-level-security).
