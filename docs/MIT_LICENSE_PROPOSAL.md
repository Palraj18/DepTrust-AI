# Approved source-only MIT license scope

> **Approved and applied.** The operative license is the root [LICENSE](../LICENSE). This document records the approved scope and exclusions for clarity; it is not a separate license grant.

## Scope applied

The MIT grant applies only to original DepTrust-authored source-code files in these locations:

- `backend/app/`, excluding `backend/app/project/schemas/`
- `backend/researchlab/`
- `backend/tests/` and `frontend/e2e/`, only original test source code and excluding fixtures/data
- `frontend/src/`, excluding `frontend/src/assets/google-g.svg`

The scope is limited to source code authored for DepTrust AI. Files in those directories that contain third-party material, generated content, data, or code without confirmed DepTrust licensing authority are excluded even if not individually enumerated here. The operative root license retains this scope statement and must remain paired with the notices for third-party components.

## Explicit exclusions

The source-only MIT grant does not apply to:

- Any dataset, external snapshot, package-name corpus, registry/API content, or other research input, including anything under `datasets/`, `research/phase9/`, `research/phase9_1/`, or other `research/` paths.
- Trained model payloads, weights, background/explanation arrays, model metadata, or other artifacts under `deployment/models/`.
- The CycloneDX/SPDX schemas under `backend/app/project/schemas/` (Apache-2.0 and upstream notices apply).
- The Google “G” logo, Google Fonts or other third-party images, fonts, marks, or assets.
- Browser/test screenshots, research figures/plots, extracted third-party figures, or other generated or non-source materials, including `docs/test-results/` and `research/**`.
- Third-party dependencies, vendored or copied code, package manifests/lockfiles as license grants, build outputs, containers, operating-system packages, or any separate upstream component. Each remains subject to its own terms.
- Documentation, reports, project history, configuration, deployment files, or other non-source-code contents of the repository.

This is not a determination that any excluded material is free to redistribute. Relevant terms and unresolved rights are recorded in [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) and [LICENSING.md](LICENSING.md).

## Approval record and maintenance conditions

The maintainer approved the source-only scope, confirmed the exact notice `Copyright (c) 2026 Palraj Thevar`, and confirmed authority over covered contributions. Files that cannot be confirmed as original and licensable remain excluded or require separate clearance. A generic repository-wide MIT statement would exceed the approved scope.

## Operative terms

Refer to the root [LICENSE](../LICENSE) for the operative MIT terms and the binding scope definition. Do not rely on a repository-level license badge to infer that excluded material is MIT-licensed.
