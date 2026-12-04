# Dataset suitability and acquisition decisions

Checked 4 December 2026. **No training or evaluation dataset is approved as ground truth yet.** Metadata inspection is complete enough to choose candidates; label adjudication remains implementation/evaluation work. No large archive, model weights, or malware payloads were downloaded.

## Keep the targets separate

| Task | Suitable label | What is not a valid substitute |
|---|---|---|
| Package existence | Registry state for a canonical ecosystem/name at a specified time, with successful controls and corroboration of missing responses | Timeout, invalid syntax, private-registry absence, or arbitrary invented names presented as observed AI errors |
| AI package hallucination | Verified AI-output provenance plus adjudicated package/reference error at generation time | A missing name in an ordinary user manifest |
| Known vulnerability | Exact package/version affected by a specific nonwithdrawn advisory, frozen at an evidence date | Package-wide CVE presence, an arbitrary latest version, or “old package” |
| Reported malicious package/version | Credible report with ecosystem, name, version scope and date; review disputed/spam/research cases | Non-existence, similarity, low downloads, or advisory-free status |
| Heuristic concern | Measured indicator and a transparent reason to review | A fabricated binary “malicious” ground-truth label |

These labels are not mutually exclusive. A registered version can be vulnerable or reported malicious. A removed malicious package can currently be absent. Do not collapse them into a three-class target.

## Candidate inventory and decision

### Trend Micro: preferred initial AI-origin observation source

[Repository](https://github.com/trendmicro/slopsquatting), pinned SHA and size in [repository review](REFERENCE_REPOSITORIES.md). MIT. The 1.58 MB JSONL was streamed through the standard-library JSON parser, not saved as a local corpus. Verified **1,400 task/model records**, with fields `model`, `question`, `question_index`, `modules`, `modulenotfound`, `modulenotfound_count`, and `module_count`. There are 14 model/workflow groups of 100 records. [Digest and summary](evidence/trendmicro_dataset_summary.json); the retained sample is covered by the adjacent MIT notice.

Suitability: historical package recommendation observations, including names recorded as missing. Limitations: no explicit ecosystem field in the inspected schema; prompts may mix technologies, duplicates recur, current registry status may differ, and the record count is not a unique-package count. It contains no independent maliciousness or exact-version vulnerability labels. Audit every selected observation's ecosystem and reference type; do not infer them from the filename.

Decision: acquire a pinned text copy during implementation after preserving its license, flatten observations, deduplicate, and adjudicate a small subset. Target 200–400 distinct package observations if there are enough valid positives; report actual usable counts. Do not force class balance by manufacturing package names. Preserve historical labels separately from current verification.

### USENIX artifact: literature anchor; not the immediate training set

[GitHub artifact](https://github.com/Spracks/PackageHallucination) offers JSON prompts, registry CSV/ZIP lists, and aggregate results. Its README says the detailed hallucinated-name results are withheld. GitHub license documentation is inconsistent. [Zenodo record 14676377](https://zenodo.org/records/14676377) explicitly lists CC BY 4.0 and a **9,934,802,766-byte ZIP**. The ZIP contents were not inspected; do not assert that it contains accessible per-package ground truth. Stack Overflow-derived material may also require source attribution/license handling.

Decision: no 9.9 GB download or rerun of model generation for the MVP. Consult published methods and request a small licensed subset only if later necessary; no messages have been sent.

### Names Can Hurt companion: conditional lexical-ML candidate

[Companion repository](https://github.com/sargamsahu1011/package-hallucination-detector) has a root MIT license. `raw_master_dataset.csv` is **13,635,517 bytes**; its header includes package name, prompt/model IDs, response, registry status, metadata, snapshot date, and label. Only a bounded header/sample prefix was read. Methods documentation claims **3,260 samples**, which was not independently counted. A different file, `selected_features2.csv`, was parsed completely: **380 rows, 16 columns**, with encoded fields; it is not interchangeable with the raw dataset.

Decision: not plug-and-play ground truth. Confirm data provenance and license coverage, decode labels, audit aliases, deduplicate, and assess snapshot/label dates. Exclude `pypi_status_code`, version presence, metadata availability, and equivalent existence proxies from any model predicting existence. Do not load untrusted pickle artifacts. Corrected package-disjoint evaluation does not by itself eliminate target leakage through metadata.

### OSV / GitHub / PyPI advisory data: best known-vulnerability evidence

[OSV query API](https://google.github.io/osv.dev/post-v1-query/) accepts ecosystem, name and exact version. [Data sources](https://google.github.io/osv.dev/data/) describe underlying sources and licenses, including CC BY 4.0 advisory datasets. There is no single fixed row count for a live API. Use a small frozen, attributed subset; no bulk dump is needed.

Decision: manually choose approximately 20–40 advisory/version cases per ecosystem if feasible, including affected, fixed, boundary, withdrawn and alias-overlap cases. Confirm version intervals from source advisories independently of the client being tested. Advisory-absent controls mean “no matching advisory in the frozen source,” not “safe.” Store source IDs, revisions, retrieval times and digest. Live checks of requests 2.19.1 and lodash 4.17.20 succeeded; [connectivity evidence](evidence/osv_connectivity.json) is not a benchmark.

### OpenSSF and Datadog: reported-malicious metadata, not a ready supervised corpus

[OpenSSF reports](https://github.com/ossf/malicious-packages) use OSV JSON. Root Apache-2.0 verified; public statistics returned **242,254 reports** at check time, not unique package/version labels. Its scope explicitly allows some borderline spam, research and obfuscation cases. [Datadog](https://github.com/DataDog/malicious-software-packages-dataset) describes **29,847 samples** in its README, npm/PyPI JSON manifests and encrypted archives. Dataset Apache-2.0 does not replace original licenses for embedded legitimate code.

Decision: select 10–20 clear, independently reported metadata cases per ecosystem for advisory lookup validation, not malware training. Respect exact compromised versions. Missing reports are unlabeled, not benign. Removed packages lack contemporary metadata, and discovery-time snapshots versus present popular negatives can make a misleadingly easy classifier. No archives or extraction scripts are required.

### micro1: useful benchmark design, unsuitable primary MVP dataset

[Fixture documentation](https://github.com/mehdiharama2-a11y/micro1-hackathon/blob/main/data/fixtures/README.md) describes 36 single-package fixtures. [Tree documentation](https://github.com/mehdiharama2-a11y/micro1-hackathon/blob/main/data/repos/README.md) describes 18 matched pairs of constructed trees. Actual reported malicious targets and artificial tree construction are different kinds of evidence. The project documents temporal metadata confounds and a payload-free positive case.

Decision: borrow the matched-pair evaluation idea in original code; do not fetch payloads. Resolve conflicting outbound-license documentation and per-package rights before reusing files. Direct-dependency scanning cannot fairly be measured as full transitive-tree detection.

### DepScope and registration census: secondary challenge sources

[DepScope snapshots](https://github.com/cuttalo/depscope-hallucinations-dataset) use CC BY-NC-SA 4.0 and contain only reported hallucination candidates, with no matched negative class. README's 161 entries are dated May 2026, not a verified current npm/PyPI total. Origin, transient errors, alternative-name claims, and snapshot duplication need review. Noncommercial/share-alike constraints make a separate research-only subset preferable.

[Registration census](https://github.com/OrygnsCode/slopsquatting-census) supplies small CSV anchor observations but derives them partly from DepScope. Its MIT code license does not automatically relicense those data. It withholds its own complete generated-name corpus. Neither source is a clean shortcut to a malware classifier.

## Required provenance record and folders

Each future dataset item needs `source_url`, immutable revision, source license/notice, SHA-256, acquisition time in UTC, ecosystem, original/canonical name, prompt/model provenance if available, label task, label time, evidence IDs, adjudication note, transformations, duplicate group and split. Record uncertainty rather than fill it with zero. Store raw corpora under ignored `datasets/`; commit small manifests, license notices and aggregate results.

Maintain separate sets: **real observations**, **adjudicated evaluation items**, and **synthetic parser/network fixtures**. Synthetic fixtures can verify behavior but cannot support empirical hallucination prevalence or malware accuracy. Present counts by task and ecosystem after exclusions. See [evaluation protocol](METHODOLOGY.md).
