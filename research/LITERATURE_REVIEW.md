# DepTrust AI: literature review

Verified on 4 December 2026. This is a bounded review, not a systematic review or evidence of worldwide novelty. Findings below belong to the cited authors; no DepTrust experiments have been run. Publication status and version matter.

## Verified papers

### 1. We Have a Package for You! A Comprehensive Analysis of Package Hallucinations by Code Generating LLMs

Joseph Spracklen, Raveen Wijewickrama, A H M Nazmus Sakib, Anindya Maiti, Bimal Viswanath, and Murtuza Jadliwala. **34th USENIX Security Symposium, 2025**, pp. 3687–3706; distinguished paper award. The requested title and USENIX URL identify the same work, not two papers.

The study analyzes 576,000 Python/JavaScript code samples from 16 LLMs using two prompt sources. It reports average hallucinated-package percentages of at least 5.2% for commercial models and 21.7% for open models, and 205,474 unique hallucinated names. These are cohort-specific measurements, not present-day universal probabilities. Mitigations include retrieval, self-detection, and fine-tuning.

Its measurement of missing packages does not establish that every name represents malware. Historical models, extraction assumptions, and changing registries limit transfer to a current scanner. The public repository withholds detailed hallucinated-name results. Opportunity for DepTrust: independently evaluate a small, timestamped verification workflow rather than reproduce large-scale generation. [Publisher and citation](https://www.usenix.org/conference/usenixsecurity25/presentation/spracklen), [full paper](https://www.usenix.org/system/files/usenixsecurity25-spracklen.pdf).

### 2. Names Can Hurt: Spotting Slopsquatting Risks Caused by Package Name Hallucinations in Local Coding LLMs

Akash Raj and Sargam Sahu. **arXiv:2608.23897v1, 24 August 2026**; verified as a preprint, with no peer-reviewed venue established here. Abstract and PDF accessed.

The system combines PyPI checks, a ten-feature Random Forest, import-name reconciliation, and a LangGraph retry/fallback pipeline. The authors report 76% hallucination-free completion on 300 prompts and a 24-person user study. These are upstream results, not DepTrust targets or replications. Section 6.10 reports that a simple two-feature rule matches or beats RF across the seven evaluation slices; Section 7.1 identifies weak metadata and small positive test counts. The fallback evaluation uses one model pair.

This directly rules out claiming novelty for “registry + Random Forest.” DepTrust should test missing-metadata bias, separate non-existence from maliciousness, and compare rules fairly. Registered lookalikes require independent evidence before calling them malicious. [Abstract](https://arxiv.org/abs/2608.23897), [PDF](https://arxiv.org/pdf/2608.23897), [companion repository](https://github.com/sargamsahu1011/package-hallucination-detector).

### 3. Beyond Typosquatting: An In-depth Look at Package Confusion

Shradha Neupane, Grant Holmes, Elizabeth Wyss, Drew Davidson, and Lorenzo De Carli. **32nd USENIX Security Symposium, 2023**, pp. 3439–3456.

The authors categorize 13 confusion mechanisms from more than 1,200 documented attacks, then evaluate detectors over npm and a survey sample. They report that 77% of surveyed matches are potentially or highly confusing, with 18% highly confusing. These survey judgments are about confusion, not malware classification accuracy. The work motivates semantic as well as typographic confusion; its scope does not independently identify an AI origin for a dependency. DepTrust may use similarity as a review prompt, but cannot treat a close name as proof of attack. [Publisher, authors, abstract and citation](https://www.usenix.org/conference/usenixsecurity23/presentation/neupane).

### 4. An Analysis of Malicious Packages in Open-Source Software in the Wild

Xiaoyan Zhou, Ying Zhang, Wenjia Niu, Jiqiang Liu, Haining Wang, and Qiang Li. **arXiv:2404.04991v3, 17 April 2025**, listing **55th IEEE/IFIP DSN, 2025** as journal/conference reference. This review accessed the arXiv abstract; full methodology was not independently audited.

The current version describes collecting 24,356 malicious packages and organizing them in a knowledge graph. It emphasizes source complementarity, repeated code, and the importance of reports for campaign context. Earlier search summaries report different totals; use the versioned source. Detection-biased collection and correlated campaigns motivate grouped evaluation. Opportunity: do not randomly split near-duplicate malicious package families or assume that registry disappearance is a maliciousness label. [Versioned primary record](https://arxiv.org/abs/2404.04991v3).

### 5. The Range Shrinks, the Threat Remains: Re-evaluating LLM Package Hallucinations on the 2026 Frontier-Model Cohort

Aleksandr Churilov. **arXiv:2605.17062v4, 9 November 2026**. The primary record says v4 supersedes earlier versions and the SCORED '26 version; use v4 for these numbers.

The abstract reports five models, 199,840 generations, and live PyPI/npm revalidation. Mention-level hallucination rates are 3.6–5.0%; generation-level rates differ. Twenty-six earlier intersection entries were valid imports with different distribution names. The abstract reports both removed-malware names and a subsequently registered malicious name, illustrating that present registry state and historical risk differ.

Only abstract-level claims were verified in this review. Its cohort and historical prompts do not represent every coding workflow. Opportunity: preserve versioned sources, distinguish import/distribution errors, and explicitly measure label drift rather than reuse stale absence labels. [Primary record and revision history](https://arxiv.org/abs/2605.17062v4).

## Requested IEEE link: unresolved

[IEEE document 10764941](https://ieeexplore.ieee.org/abstract/document/10764941) was inaccessible through the browsing tool. Searches for the exact identifier did not establish a reliable title, authors, DOI, venue, methods, or results. Do not cite it as supporting this project until its identity can be verified from publisher metadata or an author-supplied copy. Inaccessible does not mean nonexistent. No access control was bypassed.

## Additional leads and search boundaries

[Daniel Okwor's registration census](https://github.com/OrygnsCode/slopsquatting-census) links an author-hosted preprint and Zenodo DOI 10.5281/zenodo.21199427. Its repository stresses the distinction between registration and maliciousness; this review inspected repository metadata/README, not a peer-review record or replicated results. Treat it as a research lead.

Searches covered package hallucination, slopsquatting, malicious-package datasets, dependency verification, and hackathon implementations. Practical comparators include OSV-Scanner, pip-audit, GuardDog, SlopScan, and the supplied micro1 project; see [repository review](REFERENCE_REPOSITORIES.md). They already cover substantial parts of the product space. A generic dependency checker or dashboard is not itself a research gap.

## Implication for the project

Test a narrower engineering hypothesis: evidence-aware decisions can add exact-version advisory checks and honest abstention to registry-only verification while keeping false alarms and latency measurable. Claim a project contribution and evaluated integration, not a new malware oracle. See [research gap](RESEARCH_GAP.md) and [methodology](METHODOLOGY.md).
