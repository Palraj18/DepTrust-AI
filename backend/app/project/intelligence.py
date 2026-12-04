"""Verified similarity candidates and fixed-version checks; ML never overrides evidence."""

import asyncio
import json
from functools import lru_cache
from os.path import commonprefix

from packaging.version import InvalidVersion, Version
from rapidfuzz import fuzz
from rapidfuzz.distance import DamerauLevenshtein, JaroWinkler, Levenshtein

from ..config import ROOT
from ..parsers import npm_dependency, python_dependency


def identity(ecosystem, name, version=""):
    return (
        npm_dependency(name, version, "project_intelligence")
        if ecosystem == "npm"
        else python_dependency(
            name + ("==" + version if version else ""), "project_intelligence"
        )
    )


@lru_cache(maxsize=1)
def reference_rows():
    path = ROOT / "backend/app/project/reference_index.json"
    return json.loads(path.read_text(encoding="utf-8"))["references"]


def similarity_candidates(ecosystem, name, limit=2):
    refs = reference_rows()
    results = []
    if name.startswith("@") and "/" not in name:
        return results
    for row in refs:
        target = row["name"]
        if row["ecosystem"] != ecosystem or target == name:
            continue
        if name.startswith("@") or target.startswith("@"):
            if not (name.startswith("@") and target.startswith("@")):
                continue
            scope, leaf = name.split("/", 1)
            other_scope, other_leaf = target.split("/", 1)
            if scope != other_scope and leaf != other_leaf:
                continue
        distance = DamerauLevenshtein.distance(name, target)
        normalized = Levenshtein.normalized_distance(name, target)
        bounded_affix = (
            len(target) >= 5
            and not target.startswith("@")
            and (
                any(
                    name == prefix + target
                    for prefix in ("official-", "python-", "py-", "npm-", "js-")
                )
                or any(
                    name == target + suffix
                    for suffix in ("-official", "-python", "-js")
                )
            )
        )
        if not bounded_affix and (
            distance > (1 if min(len(name), len(target)) <= 5 else 2)
            or normalized > 0.3
        ):
            continue
        a = {name[i : i + 2] for i in range(len(name) - 1)}
        b = {target[i : i + 2] for i in range(len(target) - 1)}
        results.append(
            {
                "name": target,
                "ecosystem": ecosystem,
                "bounded_affix_match": bounded_affix,
                "damerau_levenshtein": distance,
                "levenshtein": Levenshtein.distance(name, target),
                "jaro_winkler": JaroWinkler.normalized_similarity(name, target),
                "bigram_jaccard": len(a & b) / max(1, len(a | b)),
                "prefix_similarity": len(commonprefix([name, target]))
                / max(len(name), len(target)),
                "suffix_similarity": len(commonprefix([name[::-1], target[::-1]]))
                / max(len(name), len(target)),
                "token_similarity": fuzz.token_set_ratio(
                    name.replace("-", " ").replace("_", " "),
                    target.replace("-", " ").replace("_", " "),
                )
                / 100,
                "provenance": row["source"],
                "explanation": "Close spelling under bounded same-ecosystem edit/similarity checks; resemblance is not maliciousness or a replacement recommendation.",
            }
        )
    return sorted(
        results, key=lambda r: (r["damerau_levenshtein"], -r["jaro_winkler"], r["name"])
    )[:limit]


async def enrich(report, scanner, settings):
    suggestions = []
    upgrades = []
    suggestion_count = 0
    upgrade_count = 0
    incomplete = False
    try:
        async with asyncio.timeout(settings.project_intelligence_seconds):
            for index, item in enumerate(report.results):
                dep = item.dependency
                if dep.reference_kind in {"invalid", "local", "unsupported"}:
                    continue
                if suggestion_count < settings.project_suggestion_checks:
                    candidates = similarity_candidates(dep.ecosystem.value, dep.name)
                    for candidate in candidates:
                        if suggestion_count >= settings.project_suggestion_checks:
                            break
                        suggestion_count += 1
                        registry = await scanner.registries[dep.ecosystem].verify(
                            identity(dep.ecosystem.value, candidate["name"])
                        )
                        if registry.state == "exists":
                            suggestions.append(
                                {
                                    "result_index": index,
                                    "original": dep.name,
                                    **candidate,
                                    "registry_state": registry.state,
                                    "verified_at": registry.evidence[
                                        0
                                    ].verified_at.isoformat()
                                    if registry.evidence
                                    else None,
                                }
                            )
                if not dep.exact_version or not any(
                    not a.reported_malicious for a in item.vulnerabilities.advisories
                ):
                    continue
                fixed = sorted(
                    {
                        v
                        for a in item.vulnerabilities.advisories
                        if not a.reported_malicious
                        for v in a.fixed_versions
                    }
                )
                fixed = sorted((v for v in fixed if valid_version(v)), key=Version)
                for version in fixed if len(fixed) <= 3 else [fixed[0], *fixed[-2:]]:
                    if upgrade_count >= settings.project_upgrade_checks:
                        incomplete = True
                        break
                    try:
                        if Version(version) <= Version(dep.exact_version):
                            continue
                    except InvalidVersion:
                        continue
                    upgrade_count += 1
                    candidate = identity(dep.ecosystem.value, dep.name, version)
                    if not candidate.exact_version:
                        continue
                    registry = await scanner.registries[dep.ecosystem].verify(candidate)
                    advisories = await scanner.osv.query_exact(candidate)
                    upgrades.append(
                        {
                            "result_index": index,
                            "package": dep.name,
                            "from_version": dep.exact_version,
                            "candidate_version": version,
                            "candidate_exists": registry.state == "exists"
                            and registry.version_state == "exists",
                            "advisory_state": advisories.state,
                            "verified_no_matching_advisories": registry.version_state
                            == "exists"
                            and advisories.state == "no_known_advisories"
                            and not advisories.error,
                            "major_change": Version(version).release[0]
                            != Version(dep.exact_version).release[0],
                            "original_advisory_ids": [
                                a.advisory_id for a in item.vulnerabilities.advisories
                            ],
                            "remaining_advisory_ids": [
                                a.advisory_id for a in advisories.advisories
                            ],
                            "declared_constraint_compatible": None,
                            "evidence": [
                                e.model_dump(mode="json")
                                for e in registry.evidence + advisories.evidence
                            ],
                            "recommendation": "Manually review this verified boundary and test compatibility. No guarantee of overall safety or absence of undisclosed vulnerabilities.",
                        }
                    )
    except TimeoutError:
        incomplete = True
    return {
        "suggestions": suggestions,
        "upgrades": upgrades,
        "partial": incomplete,
        "similarity_checks": suggestion_count,
        "upgrade_checks": upgrade_count,
        "limits": {
            "similarity_checks": settings.project_suggestion_checks,
            "upgrade_checks": settings.project_upgrade_checks,
        },
    }


def valid_version(value):
    try:
        Version(value)
        return True
    except InvalidVersion:
        return False
