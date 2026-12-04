"""Transparent evidence-to-finding rules. This module contains no trained model."""

from datetime import datetime

from .config import Settings
from .models import (
    AdvisoryResult,
    Dependency,
    Evidence,
    Finding,
    RegistryResult,
    RiskScore,
    Strategy,
    utcnow,
)

# Small, manually curated reference vocabulary, not a downloaded popularity ranking.
NAME_REFERENCES = {
    "npm": ("react", "react-dom", "lodash", "express", "axios", "typescript"),
    "PyPI": ("requests", "numpy", "pandas", "flask", "django", "fastapi", "scikit-learn"),
}


def edit_distance_one(left: str, right: str) -> bool:
    if left == right or abs(len(left) - len(right)) > 1:
        return False
    if len(left) == len(right):
        return sum(a != b for a, b in zip(left, right)) == 1
    if len(left) > len(right):
        left, right = right, left
    for index in range(len(right)):
        if left == right[:index] + right[index + 1:]:
            return True
    return False


def score_metadata(dep: Dependency, registry: RegistryResult, settings: Settings, enabled: bool) -> RiskScore:
    maximum = settings.recent_release_weight + settings.single_release_weight + settings.similar_name_weight
    values: dict[str, int | None] = {"recent_release": None, "single_release": None, "similar_name": None}
    if enabled and registry.state == "exists":
        count = registry.metadata.get("version_count")
        if isinstance(count, int) and count > 0:
            values["single_release"] = settings.single_release_weight if count == 1 else 0
        stamp = registry.metadata.get("first_release_at")
        if stamp:
            try:
                age = (utcnow() - datetime.fromisoformat(stamp)).total_seconds() / 86400
                if age >= 0:
                    values["recent_release"] = settings.recent_release_weight if age < settings.recent_release_days else 0
            except (ValueError, TypeError):
                pass
        values["similar_name"] = settings.similar_name_weight if any(
            edit_distance_one(dep.name, ref) for ref in NAME_REFERENCES[dep.ecosystem.value]
        ) else 0
    complete = all(v is not None for v in values.values())
    return RiskScore(value=sum(values.values()) if complete else None, maximum=maximum,
                     review_threshold=settings.review_threshold,
                     review_recommended=sum(values.values()) >= settings.review_threshold if complete else None,
                     evidence_complete=complete, contributions=values)


def explain(dep: Dependency, registry: RegistryResult, osv: AdvisoryResult,
            settings: Settings, strategy: Strategy) -> tuple[list[Finding], RiskScore]:
    findings = []
    input_evidence = Evidence(source="manifest_parser", details={"reference_kind": dep.reference_kind})
    reg_evidence = registry.evidence or [input_evidence]

    def add(kind, severity, message, evidence, limitations, action, rule):
        findings.append(Finding(finding_type=kind, severity=severity, explanation=message, evidence=evidence,
                                confidence_limitations=limitations, recommended_action=action, rule_id=rule))

    if registry.state == "invalid":
        add("invalid_dependency", "medium", dep.diagnostic or "Dependency identity or version syntax is invalid.",
            reg_evidence, "No registry request was made.", "Correct the declaration and scan again.", "input.invalid")
    elif registry.state == "unsupported":
        add("unsupported_reference", "medium", dep.diagnostic or "This dependency source is unsupported.",
            reg_evidence, "No local files, includes or remote reference targets were read.",
            "Verify the source manually; provide a public registry identity if appropriate.", "input.unsupported")
    elif registry.state == "unknown":
        reason = {
            "timeout": "the registry request timed out", "rate_limited": "the registry rate-limited the request",
            "scan_deadline": "the scan deadline was reached", "absence_not_confirmed": "the missing response could not be corroborated",
        }.get(registry.error, "the registry did not return usable evidence")
        add("insufficient_evidence", "medium", f"Package existence could not be verified because {reason}.",
            reg_evidence, "Unknown is not confirmed absence or a safety verdict.",
            "Retry verification before installing this dependency.", "registry.unknown")
    elif registry.state == "not_found_public":
        add("package_not_found", "high", "The package was not found in the selected public registry after corroborated checks.",
            reg_evidence, "May be a typo, private package, removed package or hallucination; AI origin is not proven.",
            "Check spelling and intended registry; do not install an unverified replacement.", "registry.absent")
    else:
        add("registry_exists", "info", "The public registry returned a matching package record.", reg_evidence,
            "Registry existence does not establish safety, publisher identity or intended functionality.",
            "Review version-specific findings and verify this is the intended package.", "registry.exists")
        if registry.version_state == "not_found":
            add("version_not_found", "high", "The package exists but the declared exact version is not listed in current registry metadata.",
                reg_evidence, "A missing version may have been removed; package existence is a separate fact.",
                "Verify the pin against release history without silently choosing latest.", "version.absent")
        elif registry.version_state == "exists":
            add("version_exists", "info", "The declared exact version is listed in current registry metadata.",
                reg_evidence, "Availability of release files and their security are separate checks.",
                "Review exact-version advisories and release restrictions.", "version.exists")
        if registry.metadata.get("selected_version_yanked"):
            add("suspicious_indicator", "medium", "At least one file for the declared Python release is marked yanked.",
                reg_evidence, "Yanking is a release restriction, not proof of maliciousness.",
                "Read the release's yanking reason and verify the intended version.", "metadata.yanked")
        if registry.metadata.get("selected_version_has_files") is False:
            add("suspicious_indicator", "medium", "The declared Python release is listed without surviving distribution files.",
                reg_evidence, "A listed version is not necessarily installable.",
                "Review release availability manually.", "metadata.no_files")
        if registry.metadata.get("deprecated"):
            scope = registry.metadata.get("deprecation_scope")
            add("suspicious_indicator", "low", f"Registry deprecation notice ({scope}): {registry.metadata['deprecated']}",
                reg_evidence, "A latest-release notice may not apply to the requested version; deprecation is not malware evidence.",
                "Review the maintainer's notice and release scope.", "metadata.deprecated")

    if dep.reference_kind in {"range", "unversioned"}:
        add("version_unresolved", "medium", "No single installed version is established by this declaration; exact-version vulnerability analysis was not performed.",
            [input_evidence], "A range or tag cannot identify the installed version; latest was not substituted.",
            "Provide an exact version from an independently obtained lockfile or environment inventory.", "version.unresolved")
    if any(c.marker for c in dep.contexts):
        add("conditional_dependency", "info", "This requirement has an environment marker; it was retained without evaluating it against the server environment.",
            [Evidence(source="manifest_parser", details={"markers": [c.marker for c in dep.contexts if c.marker]})],
            "The dependency may be inactive for your target platform.", "Check applicability for the intended runtime.", "input.marker")

    for advisory in osv.advisories:
        malicious = advisory.reported_malicious
        add("reported_malicious" if malicious else "known_vulnerability", "critical" if malicious else "high",
            f"OSV matched {advisory.advisory_id} for declared exact version {osv.assessed_version}: {advisory.summary}",
            advisory.evidence, "This is an upstream reported finding, not independent malware analysis or proof this dependency was executed. CVSS vectors remain source data.",
            "Do not install this version; review the source advisory and any documented fixed boundaries before choosing a replacement.",
            "advisory.malicious" if malicious else "advisory.vulnerability")
    if osv.state == "no_known_advisories":
        add("no_known_advisories", "info", "OSV returned no matching nonwithdrawn advisories for the declared exact version at verification time.",
            osv.evidence, "Coverage is incomplete and changes over time; no advisory is not proof of safety.",
            "Continue normal source, publisher and dependency review.", "advisory.empty")
    if osv.error:
        add("insufficient_evidence", "medium", "Vulnerability verification is incomplete because OSV did not return complete usable evidence.",
            osv.evidence or [Evidence(source="osv", details={"error": osv.error})],
            "Any retained advisory matches remain visible; missing results do not imply safety.",
            "Retry the advisory check before relying on coverage.", "advisory.unknown")

    score = score_metadata(dep, registry, settings, strategy == Strategy.hybrid and settings.rules_enabled)
    for rule, points in score.contributions.items():
        if points:
            details = {"contribution": points, "rules_version": score.rules_version,
                       "first_release_at": registry.metadata.get("first_release_at"),
                       "version_count": registry.metadata.get("version_count"),
                       "reference_names": list(NAME_REFERENCES[dep.ecosystem.value]) if rule == "similar_name" else None,
                       "recent_release_days": settings.recent_release_days if rule == "recent_release" else None}
            add("suspicious_indicator", "low", {
                "recent_release": "The earliest observed registry release is recent under the configured threshold.",
                "single_release": "Only one release is listed in the inspected registry metadata.",
                "similar_name": "The name is one edit from a member of the small curated reference vocabulary.",
            }[rule], reg_evidence + [Evidence(source="rule_engine", details=details)],
                "This weak metadata signal is not proof of maliciousness; surviving-upload timestamps can underestimate project age.",
                "Verify the intended package and publisher manually; do not auto-replace it.", "heuristic." + rule)
    if strategy == Strategy.hybrid and settings.rules_enabled and not score.evidence_complete:
        add("insufficient_evidence", "info", "The heuristic index is unavailable because required metadata is missing or the package could not be assessed.",
            reg_evidence, "Missing inputs are not scored as zero; no weights are redistributed.",
            "Review available evidence and unresolved checks directly.", "heuristic.incomplete")
    return findings, score
