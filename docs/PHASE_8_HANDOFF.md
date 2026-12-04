# Phase 8 handoff and recovery

Application version is 0.8.0. Local native implementation and verification are complete. Full distributed-runtime verification remains pending Docker/Redis prerequisites. No deployment, model training, candidate promotion, database reset, real-user role assignment, service purchase, research paper or presentation was performed.

## Current local services

The default 8000/5173 ports were taken by another project during verification. It was not stopped. DepTrust uses:

- Frontend: **http://localhost:5180**
- API: **http://127.0.0.1:8010**
- Protected native worker metrics:127.0.0.1:9101

The existing Supabase project remains `kwkyzvpiuqieoyxiinxe`. Root `.env` and `frontend/.env.local` remain private and configured. Modern keys and the backend-only metrics token are preserved. The native script sets explicit CORS origins for its selected frontend port, a validated loopback development proxy and one numeric-library thread per process; it restores the calling shell's environment afterward.

```powershell
.\scripts\deptrust.ps1 status
.\scripts\deptrust.ps1 logs
.\scripts\deptrust.ps1 restart -Service backend -ApiPort 8010 -FrontendPort 5180
.\scripts\deptrust.ps1 restart -Service worker -ApiPort 8010 -FrontendPort 5180
.\scripts\deptrust.ps1 stop
.\scripts\deptrust.ps1 start -ApiPort 8010 -FrontendPort 5180
```

Always pass the same alternate ports for individual restarts. Use the default arguments only when 8000/5173 are free. The script refuses occupied ports and reused/unrelated PIDs. Recorded process identity includes start time and command marker; Windows venv launcher children are checked. Ordinary stop preserves reports, database and Docker volumes. Native worker shutdown is cooperative.

Password login, scanning and private history were verified on 5180. Email confirmation/reset/OAuth callbacks require the chosen exact loopback callback origin in the existing Supabase Auth redirect allowlist. No email was sent and cloud redirect settings were not changed during the port workaround. Preserve existing allowed callbacks; review/add the alternate callback before using email-link flows on 5180. Do not assume an unrelated app on 5173 is DepTrust.

## Startup after interruption

1. Preserve the working tree and private configured files. Run `git status` and the environment/status script.
2. Check recorded processes/ports before restarting. A power loss can leave an ignored `.runtime/processes.json` record without live processes. Remove only that stale record after verifying the PIDs are gone; do not delete input/model/history directories to fix a PID record.
3. Start native services with the intended ports. Check `/api/v1/ready` and worker heartbeat. PostgreSQL reconciles expired leases and preserves terminal reports. Pending jobs use their stored one-hour input expiry; expired input must be resubmitted.
4. Do not replay table migrations or retrain models. Both Phase 8 migration timestamps are recorded as applied. Use the documented CLI read-only inspection/migration listing if investigating schema state.

## Recovery checkpoints

The local milestones are:

- Baseline Phase 7: `cdaaf2b`; verified 603-file archive, copied as `before-phase8.zip`.
- Durable native milestone: `0efdf72`.
- Integration milestone: `271b33e`; `phase8-integration.zip`, 675 verified files.
- Reliability milestone: `95d5c5c`; `phase8-recovery-tested.zip`, 691 verified files.
- Final local checkpoint: the completion commit and **`.git/deptrust-checkpoints/phase8-completed.zip`**. Its exact commit, file count, SHA256, CRC, per-file verification and credential scan are in **`.git/deptrust-checkpoints/phase8-completed.integrity.json`** and the ZIP's `CHECKPOINT-MANIFEST.json`.

Archives are never overwritten and nothing is pushed. They include tracked source, documentation/evidence and the 25 unchanged frozen model/data files from the verified baseline. They exclude `.env`, credentials, runtime inputs/process records, dependencies, build output and temporary accounts. Restore first into a separate reviewed directory; do not overwrite the current workspace or configured secrets. Recreate dependencies only if the environment is actually absent. Model trust manifests and bytes must match before loading.

The checkpoint command is `python -m backend.scripts.phase8_checkpoint --name completed`; it requires a clean committed tree and refuses an existing completed archive. Do not rerun it under the same name just to replace a valid checkpoint. Public GitHub test ZIP fixtures are also retained in the archive; they contain only controlled project examples.

## Remaining operational work

Follow the [Docker guide](PHASE_8_DOCKER_GUIDE.md) for manual Windows/WSL/Docker installation, private secret setup and optional monitoring. Docker system installation/features/restart are not automated. Validate real Linux image builds, shared-volume permissions, Redis TTL/auth/eviction/outage behavior, Celery delivery and recovery, broker persistence, Prometheus scrapes and Grafana rendering before claiming distributed verification. The native PostgreSQL worker remains available meanwhile.

No real user is made administrator automatically. Use the [admin guide](PHASE_8_ADMIN_GUIDE.md), review your existing confirmed account UUID locally and explicitly confirm provisioning when you choose. Supabase advisor plugin access was denied; actual CLI/RLS tests passed. The pre-existing leaked-password warning requires eligible-plan/manual settings; no plan was purchased. Email delivery remains untested. Monitoring has process metrics rather than privileged host/container exporters.

The final controlled load report records actual HTTP and background states, including backpressure/pending retries. It is not a production-scale claim.50 users were deliberately not run under the laptop budget. Temporary reserved accounts/test reports and raw fixture inputs are removed after integration checks; real users and private historical reports are preserved. ML remains Random Forest `synthetic-naming-v1`, with Linear SVM only a research preview.

## Phase 9 UI work — recorded, not started

- Discoverable scanning-mode cards and clearer scanner organization.
- Improved dependency graph layout/node sizes.
- Unified results navigation and simpler package details.
- Better research dashboard organization and SHAP visualizations.
- Professional PDF reports and stronger visual hierarchy.

Keep the new job, role, ownership, evidence and cancellation contracts intact when making those later UI changes.
