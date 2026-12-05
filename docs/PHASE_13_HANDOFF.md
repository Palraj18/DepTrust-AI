# Phase 13 handoff

Phase 11 (UI/UX Redesign) and Phase 12 (Verification) are complete. **Do not start Phase 13 or deployment automatically.**

## Immediate host action (rebuild frontend container only)

Because the Docker named pipe is restricted inside the agent sandbox, rebuild **only** the `frontend` container from an elevated/regular host PowerShell terminal so `http://localhost:5173` serves the Phase 11 redesign against the healthy backend, Redis, Celery, Prometheus, and Grafana services:

```powershell
docker compose --env-file infra/.env up -d --no-deps --build frontend
docker compose --env-file infra/.env ps
```

Do not restart volumes or alter backend/worker/Redis/Grafana/Prometheus containers unless separately required.

## Preserved boundaries

- Active scan-time classifier remains the frozen `synthetic-naming-v1` Random Forest; all 36 files under `models/` remain hash-identical to the Phase 9.1 baseline.
- Phase 6.1, Phase 9, and Phase 9.1 models remain non-active research previews.
- No backend API routes, database schema, authentication policies, or security/non-binary wording guarantees were altered.
- Never commit `.env`, `frontend/.env.local`, `infra/.env`, `infra-secrets`, or `backend/.phase4-test-accounts.json`.

## Recommended next verification (Phase 13 / MCA Demo Prep)

1. After rebuilding the `frontend` Docker container, open `http://localhost:5173` and verify visually in both dark (`Obsidian Observatory`) and light (`Alabaster Precision`) themes.
2. Sign in with your verified account and walk through one live authenticated scan in the unified Scan Studio (`/scanner`), inspect the Dependency Graph, Package Detail Drawer, SHAP Waterfall, CycloneDX SBOM download, Scan History comparison, and Settings Layout Density toggle (`Compact` vs `Comfortable`).
3. Confirm role-gated `/admin` access (if signed in as an administrator) and verify live Prometheus/Grafana dashboards remain unaffected.

## Recovery

The Phase 11 + 12 Git checkpoint and CRC/SHA-256-verified recovery archive (excluding `.env`, secrets, `node_modules`, `dist`, `.venv`, and `.runtime`) are recorded at:
- `.git/deptrust-checkpoints/phase11-12-completed.zip`
- `.git/deptrust-checkpoints/phase11-12-completed.integrity.json`

All prior checkpoints and recovery archives (`phase9-completed.zip`, `phase9-1-completed.zip`, `phase10-completed.zip`, `phase10-docker-verification.zip`, etc.) remain preserved untouched.
