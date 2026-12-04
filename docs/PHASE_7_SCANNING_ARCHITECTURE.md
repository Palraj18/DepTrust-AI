# Phase 7 scanning architecture

Version 0.7.0. Advanced inputs share the existing authenticated scanner, registry clients, OSV parser, evidence rules and trusted private-report writer. The original four modes and historical reports remain supported.

## Data flow

1. Server validates the actual Supabase user and admits a bounded request. Source/file JSON, multipart, safe in-memory ZIP or a public GitHub commit snapshot produces a list of text inputs.
2. A separate trusted Python worker reads bounded stdin. OS memory and parent wall-time limits apply. It parses manifests first, reconciles known lock instances/workspaces, then parses source using Python AST or Tree-sitter. Uploaded modules are never imported.
3. The graph stores ecosystem, normalized name, exact version only when evidenced, stable instance identity, PURL, role, file/line, import evidence and explicit unknowns. No raw source file is persisted. Invalid and non-registry references are redacted and never followed.
4. NetworkX computes evidenced root paths to depth 32 and strongly connected groups. Source-import edges are separate observations and do not make an installed transitive package direct when manifest roots exist. Unknown/unreachable depths remain unknown. Project-root IDs use ecosystem/folder so upload order cannot invent graph changes. Distinct installed copies remain distinct graph nodes; registry work is deduplicated by ecosystem/name/version.
5. The shared scanner verifies the configured cap of identities. Registry metadata, OSV exact matches, malicious-package provenance and rule explanations keep their independent evidence timestamps/hashes. Ranges never become installed versions. Upstream failures remain unknown/partial.
6. Hybrid mode adds the frozen active Random Forest naming result without SHAP. A bounded reproducible reference index produces spelling candidates that must be reverified in the appropriate registry. Similarity does not prove intent or authorize replacement.
7. Candidate fixed boundaries come from actual advisories. The candidate must exist in its registry and receives a fresh exact OSV check against all returned advisory matches. Major-version and declared-constraint concerns, remaining advisories and actual graph paths accompany recommendations. There is no automatic file modification or safety guarantee.
8. The trusted owner writer saves an immutable versioned report. Owner JWT/RLS governs later reads, deletion, graph access, CycloneDX export, comparisons and on-demand SHAP. A comparison reads two owned snapshots; it does not rewrite either.

## OSV batching

Eight to 100 eligible exact identities use `/v1/querybatch`. It returns exact-version membership IDs, not complete advisory bodies. Unique IDs are hydrated from fixed `/v1/vulns/{id}` URLs, capped at 100, and parsed by the same withdrawn/alias/package-provenance logic. Original batch and hydration response hashes/timestamps are retained. Invalid, paginated or failed entries fall back to full exact queries within the shared scan deadline. Smaller inputs use full queries to avoid hydration overhead. Unsupported/ranged declarations are not converted into exact queries.

[OSV querybatch](https://google.github.io/osv.dev/post-v1-querybatch/) and [full vulnerability lookup](https://google.github.io/osv.dev/get-v1-vulns/) document these different response shapes.

## Graph, exports and comparisons

React Flow is lazy-loaded and read-only, with bounded layer layout, search, filters, zoom/pan/fit, selected-path highlighting and branch expansion. A keyboard-accessible searchable table exposes the stored inventory. Package details reuse the existing evidence drawer. ML explanations use the existing bounded, hash-checked active model on demand and do not rerun registry checks or change the original report.

CycloneDX 1.6 JSON is validated using bundled official BOM/SPDX/JSF schemas through a local `referencing.Registry`; schema resolution never fetches a network URL. Exact declared/resolved versions, PURLs, explicit license names and available lock integrity hashes are exported with provenance. A lock integrity value is not a claim that package bytes were downloaded. Old reports export a declared inventory without invented transitive relationships. Coverage and original observation time are included.

Comparison groups identities by ecosystem/name, compares versions and separately records advisory/model/registry/finding changes. Graph differences use stable instance IDs. A changed advisory observation alone does not prove a source change or successful remediation. Partial coverage can resemble removal; comparisons disclose this.

## Persistence and authentication

Report schema version 2 adds the optional `project` object; previous records keep their original fields and evidence. Migration `20261204121358_phase7_project_reports.sql` only extends the existing validated source-type constraint. Existing RLS, grants and trusted store RPC stay intact. The migration was applied and its remote history verified for `kwkyzvpiuqieoyxiinxe`.

The initial post-login race was addressed with exact-token Auth validation, single-flight duplicate validation, awaiting readiness before private requests, and navigation only after validated identity state. A stale 401 tied to an older token cannot clear a newly validated session. No authorization check was removed or replaced by user-editable metadata.

## Phase 8 boundary

`ProjectPipeline.run`, isolated parsing and `github.snapshot` accept explicit bounded inputs and return serializable evidence. They can be wrapped in a future durable job runner. Current processing is synchronous; the UI makes no cancellation promise. Disconnecting a browser does not guarantee server cancellation. There is no Redis/Celery, production-scale throughput claim or deployment.
