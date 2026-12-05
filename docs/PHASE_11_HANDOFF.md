# Phase 11 handoff

Phase 10 is complete; **do not start Phase 11 automatically**. Use the Phase 10
report, this handoff, and the archive integrity record before any further work.

## Preserved boundaries

- Active scan-time model remains the frozen `synthetic-naming-v1` Random Forest.
  Phase 9 and 9.1 models remain research previews; do not activate or retrain
  them without a separately approved research decision.
- Keep authentication, private scan history, database records, infrastructure,
  credentials, previous checkpoints, and frozen model/data artifacts unchanged.
- Never execute uploaded code, install scanned dependencies, or run untrusted
  repository scripts. Do not add ecosystems, databases, infrastructure, or
  production deployment work under the Phase 10 scope.
- Leave SMTP pending until credentials and owner approval are available.

## Recommended next work (approval required)

1. The local Phase 10 Docker verification is complete: only backend and
   frontend were rebuilt, all seven long-running services are healthy, and the
   live Phase 9.1 API/dashboard and one authenticated manual scan-to-history
   flow were verified. Do not repeat the rebuild or alter volumes unless a new
   approved source change requires it.
2. With a dedicated owner-approved test account, future work may exercise the
   remaining UI flows: manifests, supported npm/Python lockfiles, pasted
   source, public GitHub import, project analysis, graph/SBOM, comparison,
   reports/downloads, and progress/error states. Keep external registry/OSV
   observations time-bounded and report unavailable responses explicitly.
3. Review any parser gaps against real, non-sensitive fixtures. Add support only
   when exact package identity, version, and dependency edges can be represented
   reliably; otherwise preserve the current partial/unsupported result.
4. Treat new data/model research as a separate protocol and approval. Use
   independent, time-stamped cohorts and label adjudication before drawing
   security conclusions.

## Recovery

The original Phase 10 checkpoint and archive remain preserved. The follow-up
Docker-verification commit and CRC/SHA-256-verified archive are recorded at
`.git/deptrust-checkpoints/phase10-docker-verification.zip` and
`.git/deptrust-checkpoints/phase10-docker-verification.integrity.json`.
Compare each archive's integrity record and embedded manifest before restoring
into a separate directory. Do not overwrite any earlier checkpoint or restore
over a live workspace.
