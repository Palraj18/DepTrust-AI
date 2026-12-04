# Phase 6.1 dataset audit

4 December 2026 ? synthetic-naming-v2. Preserved Phase 6:1,110 rows /370 parents /309 families. New data: **6,597 rows /2,199 parents /1,842 families**, plus a separate1,248-row unseen-transformation challenge. No attempt was made to reach20,000 rows through duplication.

## Source rights and acquisition

- Official PyPI simple index: single bounded HTML stream, up to100MB decoded metadata; deterministic SHA-priority sampling independent of popularity or outcome. Current project JSON checks require matching normalized identity and a published version. Persist only selected factual identities, source hashes and observations, not package code/descriptions or the full index.1,099 selected parents after family caps.
- Official npm search:12 documented broad query topics, at most250 metadata results/query, deduplicated and capped at6 parents/family and1,100 parents/ecosystem.1,100 selected parents. This query-based source has a different selection bias from PyPI's index sample.
- Original independently authored deterministic transformations: generator provenance, parent, seed6101 and transformation recorded for every row.
- The source scope is factual registry-name observations and original selection/transformation work. No blanket claim that all packages share a license is made. The PSF/API and npm terms were reviewed. Third-party top-PyPI ranking data was not reused because an explicit dataset license was not found.
- A separate external dataset from ecosyste-ms/typosquatting-dataset revision`ccda8797fd8bdf980a320a7fc2ae06eb1664a845` is CC0-1.0; its167 rows include research demonstrations and synthetic cases as well as reported attacks. The current README explicitly warns that its column named malicious_package does not make every row malware.119 eligible novel spelling pairs are used only as descriptive score differences, excluding unsupported/normalized-equal/fit-overlapping pairs. No binary malware accuracy is calculated. CSV, license, current README and provenance are retained in research/phase6_1/external.

Historical TrendMicro and supplementary labels retain Phase5/6 group/label limitations. USENIX README still withholds detailed hallucinated-name results; Zenodo exposes one9,934,802,766-byte CC-BY4.0 archive. Only record metadata was retrieved, never the archive. OpenSSF/OSV malicious reports remain independent authoritative evidence, not synthetic-class labels. Source review is in source_review.json; no independently suitable historical classifier cohort was discovered.

## Labels and cleaning

Class0 = unaltered registry-listed reference. Class1 = generator-created variant. Neither is a benign/malicious or historical-hallucination label. Registry registration can coexist with either origin. A small27-variant registry diagnostic is descriptive and never changes training labels or features; failed requests remain unavailable rather than proving absence.

PEP503 PyPI normalization and strict lowercase/scoped npm validation match live extraction. Original, old-benchmark and fixed-anchor identities are protected against synthetic collisions. Nine generation types are insertion, deletion, substitution, transposition, repetition, ASCII lookalike, separator, suffix and word combination. Two unique variants per original are selected deterministically.128 collisions/unchanged candidates are excluded. Each ecosystem has uncommon names, digits, multiple separators, long tokens and (npm) scopes; these are not fabricated benign labels.

| Split | Rows | Families | Original /generated | npm /PyPI |
|---|---:|---:|---:|---:|
| Training |4,272|1,178|1,424 /2,848|2,127 /2,145|
| Calibration |516|147|172 /344|273 /243|
| Threshold validation |510|148|170 /340|258 /252|
| Final test |1,299|369|433 /866|642 /657|

Prefix and token-replacement transformations never enter those fitting/calibration sets. They are generated only for the separate challenge on final-test families, alongside final-test originals. No challenge labels enter model selection or threshold fitting.

## Leakage controls and reproducibility

Normalized leading-prefix/whole-scope groups retain every original and generated variant together. No name duplicates, cross-split family overlap, prior Phase 6-family overlap or anchor-family reuse was found. The preparation pipeline and tests independently validate the manifests and fold groups. Grouping is heuristic and does not guarantee all semantic dependence is eliminated.

Current registry state, advisory IDs, source IDs, transformation operation, parent identity, collection response and metadata presence are excluded from predictors. Similarity is to fixed predeclared anchors, never each row's own parent or a vocabulary containing its held-out original. Metadata features (age, downloads, releases, publisher presence) are not imputed: synthetic names do not have a comparable observed metadata cohort, and absence would leak generator origin. Learned TF-IDF vocabulary/scaling is fit only inside training folds and finally on training rows.

Frozen references reproduce byte-identical dataset JSON, SHA256 `eb4e64491b468a79e2e6128f25ccf1a4129e7170afa5a67d0e9c4e6667dabce0`. Seeds, frozen splits, acquisition time, source hashes and per-row provenance are preserved. Reacquisition is a new temporal snapshot, not an exact reproduction.

## Limitations

One generator/cohort and query-selected npm names limit generalization. The one-original/two-variant ratio remains2:1 positive-class imbalance; use weights, majority/rule/similarity baselines and balanced accuracy. Existing registered packages are not verified safe, and external pair sources are heterogeneous. The weak unseen-transformation result is negative evidence against deployment; it was not discarded or used to fabricate a higher-performing test.
