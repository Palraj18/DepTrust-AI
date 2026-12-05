"""Primary-source bibliographic metadata plus explicit, scoped research comparison."""

import json
from html.parser import HTMLParser

import httpx

from backend.app.config import ROOT

from .prepare import OUT, write

SOURCES = [
    (
        "https://www.usenix.org/conference/usenixsecurity25/presentation/spracklen",
        2025,
        "16 models; Python/JavaScript generation and registry checks",
        "576000 generations; 205474 unique reported hallucinated names",
        "Detailed name-level results withheld",
        "Use time-scoped registry evidence; naming scores are a separate target",
    ),
    (
        "https://www.usenix.org/conference/usenixsecurity23/presentation/neupane",
        2023,
        "Package-confusion taxonomy and detectors",
        "13 categories from 1200+ documented attacks",
        "Confusion extends beyond spelling similarity",
        "No novelty claim for typo matching",
    ),
    (
        "https://www.usenix.org/conference/usenixsecurity24/presentation/huang-cheng",
        2024,
        "Static/dynamic API behavior-sequence analysis",
        "3.4 million package cache; operational malicious-package findings",
        "Code and behavior access differ from metadata-only detection",
        "Do not compare naming scores with behavioral malware detection",
    ),
    (
        "https://arxiv.org/abs/2608.23897",
        2026,
        "Local coding LLMs, registry verification and Random Forest",
        "Companion includes package-disjoint reruns and rule baseline",
        "Registry features risk circular existence prediction; prompt/name connectivity",
        "Audit source components and exclude label-generating predictors",
    ),
    (
        "https://arxiv.org/abs/2605.17062",
        2026,
        "Frontier-model replication and later registry revalidation",
        "Reported 3.6-5.0 percent hallucination rates per mention",
        "Preprint; artifact omits detailed package names",
        "Current disagreement cannot establish historical truth or attacker registration",
    ),
    (
        "https://arxiv.org/abs/2608.22652",
        2026,
        "Seven inference-time defenses, eight models, four languages",
        "RAG improves hallucination rate in 18 of 32 configurations",
        "Measurement depends on stdlib handling and recommendation utility",
        "Preserve aliases, scope and uncertainty; ASE 2026 DOI 10.1145/3832783.3837555",
    ),
    (
        "https://arxiv.org/abs/2606.13918",
        2026,
        "Bayesian calibration with registry/metadata channels",
        "1734 Python snippets; explicitly oracle-sharing baseline",
        "Preprint; judgment-based priors are not independent security probabilities",
        "Keep features, ground truth and uncertainty separate",
    ),
    (
        "https://arxiv.org/abs/2612.00737",
        2026,
        "Five-dataset duplication and attack-type audit",
        "Reports 65.5 percent mean semantic duplication; recall reductions up to 20 percent",
        "Recent preprint; results do not automatically transfer to metadata cohort",
        "Strengthen groups and disclose effective sample size",
    ),
    (
        "https://arxiv.org/abs/1705.07874",
        2017,
        "Shapley-based additive feature attribution",
        "Unified explanation framework",
        "Representation/background dependence; no causal or intent conclusion",
        "Use actual SHAP and explicit base/output units",
    ),
    (
        "https://arxiv.org/abs/1802.03888",
        2019,
        "Consistent attribution for tree ensembles",
        "Efficient tree-model explanations",
        "Background and feature dependence change interpretation",
        "Check additivity against actual predictions and reject failed explanations",
    ),
]


class Metadata(HTMLParser):
    def __init__(self):
        super().__init__()
        self.fields = {}

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "meta" and attrs.get("name", "").startswith("citation_"):
            self.fields.setdefault(attrs["name"], []).append(attrs.get("content", ""))


def main():
    path = OUT / "literature.json"
    papers = json.loads(path.read_text()) if path.exists() else []
    with httpx.Client(timeout=20, trust_env=False, follow_redirects=True) as client:
        for url, year, method, result, limitation, relevance in SOURCES:
            if any(row["url"] == url for row in papers):
                continue
            response = client.get(url)
            response.raise_for_status()
            parser = Metadata()
            parser.feed(response.text)
            papers.append(
                {
                    "title": parser.fields["citation_title"][0],
                    "authors": parser.fields["citation_author"],
                    "year": year,
                    "url": url,
                    "method": method,
                    "data_and_reported_results": result,
                    "limitations": limitation,
                    "comparison": relevance,
                    "scope": "Primary abstract/artifact and selected methods review; not independent replication or systematic review",
                }
            )
            write("literature.json", papers)
    if not any("10.3390" in row["url"] for row in papers):
        papers.append(
            {
                "title": "Metadata Compressibility and Evaluation Bias in Malicious Package Detection for NPM and PyPI",
                "authors": [
                    "Hanan Moufid",
                    "Mohamed El Ghazouani",
                    "Moulay Ahmed El Kiram",
                ],
                "year": 2026,
                "url": "https://doi.org/10.3390/jcp6050160",
                "method": "Publication-time metadata and grouped source-cohort evaluation",
                "data_and_reported_results": "3330 versions; 1490 supplied groups; public CC BY metadata",
                "limitations": "Presumed-benign labels and retrieval survivor bias; historical reconstruction not independently verified here",
                "comparison": "New separate report-membership experiment with stronger grouping",
                "scope": "Publisher page via browser, repository README/license; direct HTTP publisher request returned 403",
            }
        )
        write("literature.json", papers)
    text = [
        "# Phase 9 literature comparison",
        "",
        "Reviewed 5 December 2026. Primary abstracts, artifact documentation and selected methods; not an exhaustive systematic review. Preprints remain provisional. Results below are authors' reported findings, not DepTrust replications.",
        "",
        "| Paper / authors / year | Method and reported evidence | Limits / comparison |",
        "|---|---|---|",
    ]
    for row in papers:
        text.append(
            f"| [{row['title']}]({row['url']}) — {', '.join(row['authors'])} ({row['year']}) | {row['method']}. {row['data_and_reported_results']}. | {row['limitations']}. {row['comparison']}. |"
        )
    text.extend(
        [
            "",
            "IEEE/ACM: [ASE 2026 inference-defense paper](https://doi.org/10.1145/3832783.3837555). A [Springer Nature metadata/SHAP paper](https://www.nature.com/articles/s41598-026-69729-3) was discovered but its full text was inaccessible; its performance claims are not relied on.",
            "",
            "Supported gaps concern historical provenance, negative labels, temporal drift, connected evaluation groups and explanation fidelity. Combining registry checks, standard ML and SHAP is established prior work. DepTrust contributes a bounded reproducible audit and separation of evidence targets, not an established novel classifier or defense.",
        ]
    )
    (ROOT / "docs/PHASE_9_LITERATURE.md").write_text(
        "\n".join(text) + "\n", encoding="utf-8"
    )
    print(f"Recorded {len(papers)} primary-source papers")


if __name__ == "__main__":
    main()
