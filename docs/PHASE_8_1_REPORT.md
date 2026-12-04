# Phase 8.1 verification record

Application version: 0.8.1. Work started 2026-12-05 from local checkpoint
`66cf5bbec8e6c5c6183ac8f5dd59783ac5ebd1e6`.

Status: verification in progress. This document must not be interpreted as a
completion claim until the final measured results and remaining limitations are recorded.

The Phase 8 recovery archive passed CRC and all 806 per-file SHA256 checks.
All 25 frozen model/dataset files match the Phase 8 integrity manifest. The active
model remains Random Forest `synthetic-naming-v1`; Linear SVM v2 remains a research
preview. No training, dataset changes, deployment, or new hosted service occurred.

Docker Engine 29.10.1 and Compose 5.8.1 are available. All five hosted migrations
match local history. The official Supabase changelog and redirect documentation
were reviewed. A remote configuration dry run confirmed the existing frontend
URL and four callback URLs at port 5173; no configuration was pushed.

Resource safeguards include one solo Celery worker, 1 GiB limits for API and worker,
separate optional monitoring, bounded logs, private Redis networks, sequential
builds, and startup memory/port/native-process checks. An initial build was paused
when available host memory fell below 1 GiB, and resumed after memory exceeded
4 GiB. No unrelated application was stopped. The user subsequently approved only a 4 GiB WSL memory cap; no other WSL setting was changed.

Evidence is saved under `research/phase8_1/` and `docs/test-results/phase8-1-*`.
Historical Phase 8 evidence remains separate and is not relabeled as real
distributed verification. The explicit integration Compose override substitutes
public upstream responses only; it preserves real Auth/Postgres/Redis/Celery.
