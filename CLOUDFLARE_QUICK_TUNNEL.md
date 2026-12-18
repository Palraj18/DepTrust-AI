# Temporary Cloudflare Quick Tunnel demo

This is an opt-in overlay for the existing local Docker stack. It does not change `compose.yml` or start a tunnel. The frontend remains the only application entry point; `/api` calls stay same-origin and are proxied by the existing Nginx container to the private backend. Redis, worker, Grafana, Prometheus, and the backend remain unpublished.

Quick Tunnel hostnames are random and change each time a tunnel is created. Do not use a wildcard CORS origin or a wildcard Supabase redirect. The overlay requires one exact `https://<name>.trycloudflare.com` origin and binds the published frontend port to host loopback while it is applied.

## 1. Check local prerequisites

Open a new PowerShell window after installing cloudflared, then run from the repository root:

```powershell
winget list --id Cloudflare.cloudflared --exact
$Cloudflared = (Get-Command cloudflared.exe -ErrorAction Stop).Source
& $Cloudflared --version
docker ps --format "{{.Names}} {{.State}} {{.Ports}}"
curl.exe -sS -o NUL -w "frontend=%{http_code}`n" http://127.0.0.1:5173/
curl.exe -sS -o NUL -w "same-origin-api=%{http_code}`n" http://127.0.0.1:5173/api/v1/health
```

The first health request through `/api/health` is not an application route; use `/api/v1/health`. Keep the direct backend port, Redis, worker, and monitoring ports out of the tunnel command.

## 2. Prepare the exact hostname

Do this only when ready for the public demo. Use the two authorized test account email addresses for Cloudflare's additional email PIN gate. Replace the example addresses; do not paste passwords or API keys into this command.

In PowerShell window 1, keep this process open and copy the generated URL:

```powershell
& $Cloudflared tunnel --url http://127.0.0.1:5173 `
  --allowed-mail 'test-user-a@example.test' `
  --allowed-mail 'test-user-b@example.test'
```

Cloudflare Quick Tunnels are temporary, have no uptime guarantee, allow at most 200 in-flight requests, and do not support SSE. The email PIN gate only controls who reaches the demo; Supabase authentication and RLS remain required inside the application.

In PowerShell window 2, from the repository root, paste the exact URL printed in window 1. The validation rejects paths, ports, query strings, other domains and non-HTTPS URLs:

```powershell
$TunnelUrl = Read-Host 'Paste the exact https://<name>.trycloudflare.com URL'
$TunnelMatch = [regex]::Match(
  $TunnelUrl.Trim(),
  '^https://(?<host>[a-z0-9]+(?:-[a-z0-9]+)*\.trycloudflare\.com)/?$'
)
if (-not $TunnelMatch.Success) { throw 'Expected one exact HTTPS trycloudflare.com hostname with no path, port, query, or fragment.' }
$TunnelHost = $TunnelMatch.Groups['host'].Value
$env:DEPTRUST_QUICK_TUNNEL_ORIGIN = "https://$TunnelHost"
```

The `compose.quick-tunnel.yml` overlay sets CORS to both existing local origins plus this single exact HTTPS origin. It keeps the internal host allowlist and explicitly trusted Docker proxy subnets. The frontend forwards API requests to `backend:8000` and normalizes the upstream Host to `localhost:8000`; the backend therefore validates its trusted internal proxy/host boundary while CORS checks the browser's exact tunnel Origin. Do not add Cloudflare IP ranges as trusted proxies or enable forwarded-header trust.

Validate the resolved configuration before applying it:

```powershell
docker compose --env-file infra/.env -f compose.yml -f compose.quick-tunnel.yml config --quiet
$Compose = docker compose --env-file infra/.env -f compose.yml -f compose.quick-tunnel.yml config --format json | ConvertFrom-Json
$Compose.services.frontend.ports | Format-Table host_ip, published, target
$Compose.services.backend.environment.DEPTRUST_CORS_ORIGINS
$Compose.services.backend.environment.DEPTRUST_TRUSTED_PROXY_NETWORKS
```

Confirm the frontend host IP is `127.0.0.1`, the CORS list contains only localhost and the exact tunnel origin, and the proxy subnets are the expected Compose networks. Applying the overlay recreates only backend and frontend, causing a brief local interruption; Redis, worker and monitoring stay running. Run this only when that interruption is acceptable:

```powershell
docker compose --env-file infra/.env -f compose.yml -f compose.quick-tunnel.yml up -d --no-deps backend frontend
docker compose --env-file infra/.env -f compose.yml -f compose.quick-tunnel.yml ps
```

## 3. Configure Supabase Auth for that demo hostname

In Supabase Dashboard → Authentication → URL Configuration, add only this exact URL to **Redirect URLs**:

```text
https://<the-current-random-name>.trycloudflare.com/auth/callback
```

The app derives the callback from `window.location.origin`; password recovery returns to the same callback with a safe `next=/reset-password` query. Do not set the Supabase Site URL to the random tunnel URL and do not add `*.trycloudflare.com`. Remove this redirect entry when the demo ends. The Supabase MCP session in the preparation environment may require reauthentication; do not substitute or expose a server key to bypass that.

## 4. Verify the demo

After applying the overlay, verify that the generated origin responds and its API remains same-origin:

```powershell
Invoke-WebRequest -Uri "$env:DEPTRUST_QUICK_TUNNEL_ORIGIN/api/v1/health" -UseBasicParsing
```

Complete the Cloudflare email PIN gate, then sign into the application with the two authorized Supabase test accounts in separate private browser profiles. For each account, create one harmless test scan, confirm its own history shows that scan, then switch accounts and confirm the other user's scan is absent and inaccessible by direct history/report URL. Do not use non-test user data. Verify that sign-up/confirmation and password recovery return to the current hostname's `/auth/callback`; the app tests cover the local callback construction and unsafe return-path rejection.

The backend scan limiter remains enabled (30 scans per minute per API process by default); request-capacity and project admission limits also remain active. Quick Tunnel's 200 in-flight request ceiling is separate. Do not send a burst of scans to test rate limits against shared Supabase accounts; the local security test suite includes rate-limit coverage.

## 5. End the demo and restore the normal local Compose configuration

Press **Ctrl+C** in PowerShell window 1 to stop only cloudflared. Remove the temporary redirect URL from Supabase Auth. Then restore the base local Compose service configuration without taking the whole stack down:

```powershell
Remove-Item Env:DEPTRUST_QUICK_TUNNEL_ORIGIN -ErrorAction SilentlyContinue
docker compose --env-file infra/.env -f compose.yml up -d --no-deps backend frontend
docker ps --format "{{.Names}} {{.State}} {{.Ports}}"
```

Do not use `docker compose down`; it would stop the rest of the local application and monitoring services.
