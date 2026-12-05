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

1. Rebuild/restart only the local demo services when explicitly approved; the
   currently running container backend predates Phase 10 and returns 404 for the
   new Phase 9.1 aggregate route. Do not overwrite or migrate user data to make
   the verification pass.
2. With a dedicated owner-approved test account, exercise the complete UI flow:
   manual and manifest scans, supported npm/Python lockfiles, pasted source,
   public GitHub import, project analysis, graph/SBOM, comparison, history,
   reports/downloads, and progress/error states. Keep external registry/OSV
   observations time-bounded and report unavailable responses explicitly.
3. Review any parser gaps against real, non-sensitive fixtures. Add support only
   when exact package identity, version, and dependency edges can be represented
   reliably; otherwise preserve the current partial/unsupported result.
4. Treat new data/model research as a separate protocol and approval. Use
   independent, time-stamped cohorts and label adjudication before drawing
   security conclusions.

## Recovery

The Phase 10 checkpoint commit is the Git recovery point. The verified archive
is `.git/deptrust-checkpoints/phase10-completed.zip`; compare it with
`.git/deptrust-checkpoints/phase10-completed.integrity.json` and its embedded
`CHECKPOINT-MANIFEST.json` before restoring into a separate directory. Do not
overwrite any earlier checkpoint or restore over a live workspace.
