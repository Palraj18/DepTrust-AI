"""Compare authorized immutable observations without calling a changed advisory a code change."""


def compare_reports(before, after):
    def index(report):
        groups = {}
        for result in report.results:
            d = result.dependency
            groups.setdefault((d.ecosystem.value, d.name), []).append(result)
        return groups

    def ml_signature(items):
        return (
            [(r.ml or {}).get("model_version") for r in items],
            [(r.ml or {}).get("state") for r in items],
            [(r.ml or {}).get("synthetic_variant_probability") for r in items],
        )

    a = index(before)
    b = index(after)
    added = []
    removed = []
    updated = []
    evidence = []

    def versions(items):
        return sorted(
            {r.dependency.exact_version or r.dependency.requested for r in items}
        )

    def advisories(items):
        return {x.advisory_id for r in items for x in r.vulnerabilities.advisories}

    for key in sorted(a.keys() | b.keys()):
        item = {"ecosystem": key[0], "name": key[1]}
        if key not in a:
            added.append({**item, "versions": versions(b[key])})
            continue
        if key not in b:
            removed.append({**item, "versions": versions(a[key])})
            continue
        if versions(a[key]) != versions(b[key]):
            updated.append(
                {**item, "before": versions(a[key]), "after": versions(b[key])}
            )
        old = advisories(a[key])
        new = advisories(b[key])
        old_ml = [(r.ml or {}).get("model_version") for r in a[key]]
        new_ml = [(r.ml or {}).get("model_version") for r in b[key]]
        old_states = [
            (
                r.registry.state,
                r.registry.version_state,
                r.vulnerabilities.state,
                tuple((f.rule_id, str(f.severity)) for f in r.findings),
            )
            for r in a[key]
        ]
        new_states = [
            (
                r.registry.state,
                r.registry.version_state,
                r.vulnerabilities.state,
                tuple((f.rule_id, str(f.severity)) for f in r.findings),
            )
            for r in b[key]
        ]
        if (
            old != new
            or old_ml != new_ml
            or old_states != new_states
            or ml_signature(a[key]) != ml_signature(b[key])
        ):
            evidence.append(
                {
                    **item,
                    "new_advisory_matches": sorted(new - old),
                    "no_longer_matching": sorted(old - new),
                    "model_versions_before": old_ml,
                    "model_versions_after": new_ml,
                    "interpretation": "Evidence/model observations changed; this alone is not proof the dependency was fixed or source code changed.",
                }
            )

    def edges(report):
        graph = (report.project or {}).get("graph", {})
        nodes = {n["id"]: n for n in graph.get("nodes", [])}
        return {
            (
                nodes[e["source"]]["id"],
                nodes[e["target"]]["id"],
                nodes[e["target"]].get("version"),
                e["relation"],
            )
            for e in graph.get("edges", [])
        }

    old_edges = edges(before)
    new_edges = edges(after)
    return {
        "schema_version": 1,
        "before_id": str(before.scan_id),
        "after_id": str(after.scan_id),
        "before_time": before.scanned_at.isoformat(),
        "after_time": after.scanned_at.isoformat(),
        "added": added,
        "removed": removed,
        "updated": updated,
        "evidence_changes": evidence,
        "graph_edges_added": sorted(new_edges - old_edges, key=str),
        "graph_edges_removed": sorted(old_edges - new_edges, key=str),
        "limitations": [
            "Only identities covered by both reports are comparable; partial coverage may resemble removal.",
            "Registry/advisory observations and model versions can change independently of dependency files.",
        ],
    }
