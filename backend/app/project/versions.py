"""Ecosystem constraints: conservative results when syntax/markers are not resolvable."""

from packaging.specifiers import SpecifierSet
from packaging.version import Version
from semantic_version import NpmSpec
from semantic_version import Version as NpmVersion


def satisfies(ecosystem, version, requested):
    try:
        if ecosystem == "npm":
            return NpmSpec(requested or "*").match(NpmVersion(version))
        return Version(version) in SpecifierSet(requested.split(";", 1)[0] or "")
    except (ValueError, TypeError):
        return None


def conflict_analysis(graph):
    nodes = {n["id"]: n for n in graph["nodes"]}
    out = []
    for edge in graph["edges"]:
        node = nodes[edge["target"]]
        if (
            node.get("version")
            and edge.get("requested")
            and satisfies(node["ecosystem"], node["version"], edge["requested"])
            is False
        ):
            if ";" in edge["requested"]:
                out.append(
                    {
                        "kind": "conditional_compatibility_concern",
                        "source": edge["source"],
                        "target": node["id"],
                        "message": "Version differs under a conditional Python requirement; marker/extras need target-environment review.",
                    }
                )
            else:
                out.append(
                    {
                        "kind": "confirmed_constraint_mismatch",
                        "source": edge["source"],
                        "target": node["id"],
                        "message": "The evidenced resolved version does not satisfy this declared constraint.",
                    }
                )
    # Exact pins in the same declaration root can prove incompatible requirements.
    # Cross-root workspace constraints and separate installed versions cannot.
    declarations = {}
    for edge in graph["edges"]:
        node = nodes[edge["target"]]
        spec = edge.get("requested", "")
        if node["kind"] != "package" or not spec:
            continue
        if node.get("reference_kind") in {"unsupported", "invalid"}:
            out.append(
                {
                    "kind": "unsupported_version_specification",
                    "source": edge["source"],
                    "target": node["id"],
                    "message": "This version/reference syntax was not resolved or fetched.",
                }
            )
        if edge["relation"] == "declared":
            declarations.setdefault(
                (edge["source"], node["ecosystem"], node["name"]), []
            ).append((node, spec))
    for (root, ecosystem, name), items in declarations.items():
        for i, (left, left_spec) in enumerate(items):
            for right, right_spec in items[i + 1 :]:
                incompatible = (
                    left.get("version")
                    and satisfies(ecosystem, left["version"], right_spec) is False
                ) or (
                    right.get("version")
                    and satisfies(ecosystem, right["version"], left_spec) is False
                )
                if incompatible:
                    conditional = (
                        any(
                            c.get("marker") or c.get("extras")
                            for n in (left, right)
                            for c in n.get("contexts", [])
                        )
                        or ";" in left_spec + right_spec
                    )
                    out.append(
                        {
                            "kind": "conditional_compatibility_concern"
                            if conditional
                            else "incompatible_declared_constraints",
                            "source": root,
                            "name": name,
                            "ecosystem": ecosystem,
                            "constraints": [left_spec, right_spec],
                            "message": "A declared exact pin cannot satisfy the other requirement. Conditional groups/markers require target-environment review."
                            if conditional
                            else "These declarations cannot share one version under the supported exact-pin semantics; this does not simulate package-manager resolution.",
                        }
                    )
    out.extend(
        {
            "kind": "missing_or_unresolved_lock_entry",
            "message": i["message"],
            "file": i["file"],
        }
        for i in graph.get("issues", [])
        if "lock" in i["message"].lower()
        and any(
            w in i["message"].lower() for w in ("missing", "unresolved", "no matching")
        )
    )
    seen = {}
    for n in nodes.values():
        if n["kind"] == "package" and n.get("version"):
            key = (n["ecosystem"], n["name"])
            seen.setdefault(key, set()).add(n["version"])
    out.extend(
        {
            "kind": "multiple_versions_information",
            "ecosystem": e,
            "name": name,
            "versions": sorted(versions),
            "message": "Multiple installed versions are not automatically a conflict.",
        }
        for (e, name), versions in seen.items()
        if len(versions) > 1
    )
    return out[:500]
