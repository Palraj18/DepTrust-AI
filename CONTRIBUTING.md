# Contributing

Thank you for considering a contribution to DepTrust AI. The project is research-oriented and handles security evidence cautiously; changes should preserve the distinction between confirmed observations, incomplete data, and experimental model output.

## Before opening a pull request

1. Search existing issues and documentation, then open an issue for a substantial change.
2. Keep changes focused. Do not change authentication, database ownership rules, deployment settings, or application behavior without first agreeing on scope with the maintainer.
3. Do not add credentials, personal scan data, generated local files, trained artifacts, or datasets with unclear permissions.
4. Do not upload a package, repository, or report containing private code or credentials in an issue.
5. Follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Development setup

The documented local runtime is Python 3.11 and Node.js 22.13.0. In PowerShell, from a fresh repository checkout:

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --only-binary=:all: -r backend/requirements.lock.txt
Copy-Item .env.example .env
Copy-Item frontend\.env.example frontend\.env.local
```

Set only authorized values in the ignored environment files. Authenticated local workflows require access to the currently configured Supabase project; project-level setup is not independently configurable by contributors yet. Never copy a server-only key into a `VITE_` variable. See [Supabase setup](docs/SUPABASE_SETUP.md).

Start the backend from the repository root:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

Start the frontend in a second terminal:

```powershell
Set-Location frontend
npm ci
npm run dev
```

The web app is available at <http://localhost:5173>. Do not run opt-in live tests against production accounts or services; follow their test handoff and fixture cleanup instructions.

## Tests and checks

From the repository root:

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m pip check
```

From `frontend/`:

```powershell
npm run lint
npm test
npm run build
```

Add focused tests for behavior changed by the pull request. Clearly distinguish offline/unit checks from live network, database, and browser checks. Do not report a live test as passed if it was skipped or run without its required fixture.

## Change expectations

- Preserve fail-closed and bounded input handling; do not install or execute scanned packages.
- Keep evidence provenance, timestamps, uncertainty, and exact-version semantics intact.
- A model score must not override registry/advisory evidence or be described as proof of safety, malware, or AI authorship.
- Do not retrain, replace, promote, or edit frozen research results without an explicitly reviewed research plan.
- Avoid unrelated refactors, new dependencies, and UI/UX changes bundled with backend or documentation work.
- For documentation, verify links and commands against the current code/configuration. Mark unavailable or historical behavior clearly.
- For dependency or data additions, state the upstream, version/revision, license, source URL, and whether redistribution is permitted.

## Pull requests

Use the [pull request template](.github/PULL_REQUEST_TEMPLATE.md). Include the problem, focused implementation summary, tests actually run, documentation changes, and any security/privacy/licensing impact. Keep screenshots free of credentials, personal identifiers, and private user data.

## Licensing status

The root [LICENSE](LICENSE) grants MIT rights only to original source-code files in the explicitly listed paths, with the notice `Copyright (c) 2026 Palraj Thevar`. Datasets, models, schemas, dependencies, assets, reports, and other excluded contents are not covered by that grant; consult [the licensing scope](docs/MIT_LICENSE_PROPOSAL.md) and [third-party notices](THIRD_PARTY_NOTICES.md). No separate contributor license agreement is in place. Before contributing to a covered source path, confirm that you have authority to license your contribution under the same scope-limited MIT terms. Discuss data, model, or third-party asset contributions with the maintainer before adding them, and preserve each upstream notice and restriction.
