"""Clean an external cohort without inventing labels or an impossible temporal split."""

import hashlib
import json
import sys
from collections import Counter

from backend.app.config import ROOT
from backend.app.ml.features import family, normalize

OUT = ROOT / "research/phase9"


def write(name, value):
    path = OUT / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, ensure_ascii=True), encoding="utf-8")


def clean(entries):
    rows, excluded, seen = [], Counter(), set()
    for entry in entries:
        ecosystem = {"npm": "npm", "pypi": "PyPI"}.get(entry.get("ecosystem"))
        if not ecosystem:
            excluded["unsupported_ecosystem"] += 1
            continue
        if entry.get("source") != "observed":
            excluded["research_or_pattern_not_observed"] += 1
            continue
        try:
            name = normalize(ecosystem, entry["package_name"])
        except (ValueError, KeyError):
            excluded["invalid_identity"] += 1
            continue
        if ecosystem == "PyPI" and name in sys.stdlib_module_names:
            excluded["stdlib_reference_not_distribution"] += 1
            continue
        key = (ecosystem, name)
        if key in seen:
            excluded["normalized_duplicate"] += 1
            continue
        seen.add(key)
        rows.append(
            {
                "id": hashlib.sha256((ecosystem + ":" + name).encode()).hexdigest()[
                    :16
                ],
                "ecosystem": ecosystem,
                "name": name,
                "family": family(ecosystem, name),
                "first_seen_at": entry.get("first_seen_at"),
                "source_claim": "Source-asserted observed missing package; raw generation/prompt evidence unavailable",
                "source": "observed",
                "historical_claim": "missing",
                "label": None,
                "split": "external_descriptive_only",
                "alternative": entry.get("likely_real_alternative"),
            }
        )
    return sorted(rows, key=lambda row: row["id"]), dict(excluded)


def validate_splits(rows):
    names, groups, parents = {}, {}, {}
    for row in rows:
        key = (row["ecosystem"], normalize(row["ecosystem"], row["name"]))
        if key in names:
            raise ValueError("Duplicate normalized identity")
        names[key] = row["split"]
        for mapping, key in [
            (groups, row["family"]),
            (parents, (row["ecosystem"], row.get("parent", row["name"]))),
        ]:
            if key in mapping and mapping[key] != row["split"]:
                raise ValueError("Family/parent leakage across splits")
            mapping[key] = row["split"]
        if row["label"] not in [0, 1]:
            raise ValueError("Missing or unsupported label")
    return {
        "rows": len(rows),
        "families": len(groups),
        "unique_names": len(names),
        "cross_split_overlap": 0,
    }


def main():
    source = OUT / "discovery/cuttalo/snapshots/2026-09-20.json"
    raw = json.loads(source.read_text(encoding="utf-8"))
    rows, excluded = clean(raw["entries"])
    old = json.loads((ROOT / "datasets/phase6_1/dataset.json").read_text())
    split_proof = validate_splits(old["rows"])
    fit = [
        row
        for row in old["rows"]
        if row["split"] in {"train", "calibration", "validation"}
    ]
    fit_names = {
        (row["ecosystem"], normalize(row["ecosystem"], row["name"])) for row in fit
    }
    fit_families = {row["family"] for row in fit}
    for row in rows:
        row["prior_fit_name_overlap"] = (row["ecosystem"], row["name"]) in fit_names
        row["prior_fit_family_overlap"] = row["family"] in fit_families
    write("external/observations.json", rows)
    write(
        "split_manifest.json",
        {
            "training": [],
            "validation": [],
            "independent_test": [],
            "external_descriptive_only": [row["id"] for row in rows],
            "reason": "One source-asserted class, no generation/prompt IDs, no independently adjudicated negative cohort. No invented train/test split.",
        },
    )
    write(
        "dataset_audit.json",
        {
            "source": "Rubino, V. (2026). DepScope hallucinations dataset. depscope.dev",
            "license": "CC-BY-NC-SA-4.0",
            "snapshot": "2026-09-20",
            "source_sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
            "raw_entries": len(raw["entries"]),
            "ecosystems": dict(Counter(row["ecosystem"] for row in raw["entries"])),
            "source_types": dict(Counter(row["source"] for row in raw["entries"])),
            "eligible_observations": len(rows),
            "eligible_ecosystems": dict(Counter(row["ecosystem"] for row in rows)),
            "exclusions": excluded,
            "families": len({row["family"] for row in rows}),
            "prior_fit_name_overlap": sum(
                row["prior_fit_name_overlap"] for row in rows
            ),
            "prior_fit_family_overlap": sum(
                row["prior_fit_family_overlap"] for row in rows
            ),
            "temporal_split": "Not valid: first_seen_at is the provider observation time, not independently verified generation/label time; one class only",
            "training_approved": False,
            "independent_binary_evaluation_approved": False,
            "missing_metadata": "Do not impute absent publisher, age, downloads or release data into predictors: missingness confounds registry status",
            "existing_synthetic_split_audit": split_proof,
            "label_targets": [
                "current registry state",
                "historical source claim",
                "synthetic naming origin",
                "reported maliciousness",
                "exact-version known advisory",
            ],
            "limitations": [
                "Provider claims lack raw prompts, model IDs and responses",
                "Positive-only selection cannot estimate precision, FPR, accuracy, ROC-AUC or calibration",
                "Family grouping is heuristic",
                "Current registration does not adjudicate historical existence or safety",
            ],
        },
    )
    print(
        json.dumps(
            {
                "external_rows": len(rows),
                "exclusions": excluded,
                "training_approved": False,
            }
        )
    )


if __name__ == "__main__":
    main()
