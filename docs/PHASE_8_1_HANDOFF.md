# Phase 8.1 local handoff

Run commands in the project root with PowerShell. Keep Docker Desktop running for
Docker mode. Avoid simultaneously running native and Docker services.

## Startup and shutdown

```powershell
# Native development (existing .venv and frontend dependencies)
./scripts/deptrust.ps1 start
./scripts/deptrust.ps1 status
./scripts/deptrust.ps1 stop

# First Docker build/start: requires at least 3 GiB available RAM
./scripts/deptrust.ps1 docker-start

# Subsequent startup using the already built images
./scripts/deptrust.ps1 docker-start -NoBuild
./scripts/deptrust.ps1 docker-status
./scripts/deptrust.ps1 docker-restart
./scripts/deptrust.ps1 docker-logs

# Optional monitoring, started separately
./scripts/deptrust.ps1 monitoring-start
./scripts/deptrust.ps1 monitoring-stop

# Stop containers/networks while preserving named volumes
./scripts/deptrust.ps1 docker-stop
```

`docker-start -Monitoring` includes monitoring. Port conflicts are reported and
unrelated processes are preserved. `-ApiPort 8010 -FrontendPort 5180` is supported;
using a different frontend port also requires the corresponding exact Supabase
callback allowlist entries before email/OAuth redirects can work. Default 5173
callbacks already match the remote configuration. No CLI migration push is needed.

| Service | Local address |
| --- | --- |
| React frontend | http://localhost:5173 |
| FastAPI documentation | http://127.0.0.1:8000/docs |
| Readiness | http://127.0.0.1:8000/api/v1/ready |
| Prometheus | http://127.0.0.1:9090 |
| Grafana | http://127.0.0.1:13000 |

Redis and worker metrics have no host port. Do not run `down -v`, volume prune,
global container cleanup or WSL shutdown to stop this project. If memory is low,
stop optional monitoring and unused services first. Builds are sequential; only the user-approved 4 GiB WSL memory cap was changed; no other WSL setting was modified. Stopping unused Docker Desktop during native
tests can release idle build memory, after all project containers have stopped.

## Monitoring credentials

Both local monitoring usernames are `deptrust`. Passwords are generated privately
outside the repository. `infra/.env` contains only the private directory path and
optional port choices. Open the `grafana_password` or `prometheus_password` file
locally in that directory when signing in. Do not paste passwords into chat,
commit them, or include them in screenshots. Application metrics use a separate
bearer token; the frontend receives only the approved public Supabase key.

## Existing-account administrator provisioning

No real account was promoted. Find your existing confirmed account UUID in
[Supabase Auth Users](https://supabase.com/dashboard/project/kwkyzvpiuqieoyxiinxe/auth/users).
Preview locally, review the UUID, then explicitly confirm only if desired:

```powershell
./.venv/Scripts/python.exe -m backend.scripts.phase8_admin --user YOUR-ACCOUNT-UUID
./.venv/Scripts/python.exe -m backend.scripts.phase8_admin --user YOUR-ACCOUNT-UUID --confirm
```

The service-only function validates the account and writes an audit record with
the role change. Neither profile fields nor user-editable JWT metadata grant
privileges. See PHASE_8_ADMIN_GUIDE.md for current-role checks and self-lockout rules.

## Email confirmations and password recovery

Remote configuration inspection confirmed Site URL `http://localhost:5173`, email
confirmation enabled, and callbacks at `/auth/callback` and
`/auth/callback?next=/reset-password` for both localhost and 127.0.0.1 on port 5173.
No remote configuration was changed. SMTP delivery to a real mailbox has not been
tested, and a dry-run config comparison does not establish custom SMTP credentials.

If delivery is needed, open
[Authentication SMTP](https://supabase.com/dashboard/project/kwkyzvpiuqieoyxiinxe/auth/smtp)
and configure an existing SMTP service's host, port, username, password, verified
sender address and sender name. Keep these credentials in Supabase, not the app or
chat. Follow the provider's domain verification/DKIM/SPF instructions if applicable.
Use the supported `{{ .ConfirmationURL }}` link in confirmation and reset templates;
keep the existing exact local callback allowlist. Test signup confirmation and
forgot-password delivery with a mailbox you control, then verify the link reaches
this frontend and recovery changes the password successfully. No service purchase
or email to another person is required by this implementation.

Supabase's default sending service restricts recipients and has a small rate limit;
it does not demonstrate general mailbox delivery. Sources reviewed on 2026-12-05:
[SMTP](https://supabase.com/docs/guides/auth/auth-smtp),
[email templates](https://supabase.com/docs/guides/auth/auth-email-templates),
[redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls), and
[changelog](https://supabase.com/changelog.md).

## Research, recovery and limitations

RF `synthetic-naming-v1` remains active and Linear SVM v2 remains a research
preview. The same 25 model/dataset files are frozen; no training was performed.
Historical reports remain immutable. Registry evidence is time-specific and a
synthetic naming indicator is not a real-world malicious-package detector.

Final Git/archive identifiers, measured tests and remaining limitations are in
PHASE_8_1_REPORT.md. Restore only into a separate directory after verifying the
archive manifest; credentials and dependency installations are intentionally absent.

PowerShell 5.1 redirected Docker progress is handled as text; actual nonzero exit
codes still fail. Startup waits for container health. Restart/status and native
startup/restart/stop were verified. The final report links all monitoring screenshots.
