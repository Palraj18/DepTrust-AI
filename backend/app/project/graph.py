"""Evidence-only graph builder: distinct instances, unresolved edges and stable identity."""

import hashlib
import re
from collections import defaultdict
from pathlib import PurePosixPath

import networkx as nx
from packageurl import PackageURL

from ..parsers import npm_dependency, python_dependency


def reference_text(value):
    text = str(value)
    if re.search(r"://|git\+|(?:file|link|portal|patch):|\\", text):
        return "[non-registry reference redacted]"
    return text


class GraphBuilder:
    def __init__(self, limit=1200):
        self.nodes = {}
        self.edges = {}
        self.imports = []
        self.issues = []
        self.pending = []
        self.limit = limit
        self.files = []
        self.project_roots = {}

    def observe(self, observation):
        if len(self.imports) >= 5000:
            raise ValueError("Import observation limit exceeded")
        self.imports.append(observation)

    def project_root(self, path, ecosystem, name=None):
        key = (ecosystem, str(PurePosixPath(path).parent))
        if key not in self.project_roots:
            self.project_roots[key] = self.root(
                path, name, identity="project:" + ecosystem + ":" + key[1]
            )
        ident = self.project_roots[key]
        if name:
            self.nodes[ident]["name"] = str(name)[:100]
        self.nodes[ident].setdefault("evidence_files", [])
        if path not in self.nodes[ident]["evidence_files"]:
            self.nodes[ident]["evidence_files"].append(path)
        return ident

    def issue(self, path, reason, line=None, kind="limitation"):
        if len(self.issues) < 500:
            self.issues.append(
                {
                    "file": path,
                    "line": line,
                    "kind": kind,
                    "message": re.sub(
                        r"(?:https?|git\+https?|ssh|file)://\S+",
                        "[URL redacted]",
                        reason,
                    )[:250],
                }
            )

    def root(self, path, name=None, *, identity=None):
        ident = identity or "root:" + path
        if ident not in self.nodes:
            if len(self.nodes) >= self.limit:
                raise ValueError("Dependency graph component limit exceeded")
            self.nodes[ident] = {
                "id": ident,
                "kind": "project",
                "name": str(
                    name
                    or (
                        str(PurePosixPath(path).parent)
                        if str(PurePosixPath(path).parent) != "."
                        else "Project"
                    )
                )[:100],
                "file": path,
                "ecosystem": None,
                "version": None,
                "roles": [],
            }
        return ident

    def package(
        self,
        ecosystem,
        name,
        requested="",
        file="",
        instance="",
        role="unknown",
        line=None,
        statement=None,
    ):
        dep = (
            npm_dependency(name, str(requested), file)
            if ecosystem == "npm"
            else python_dependency(
                name
                + (
                    str(requested)
                    if str(requested).startswith(("<", ">", "=", "!", "~", ";", "["))
                    else "==" + str(requested)
                    if requested
                    else ""
                ),
                file,
                line,
            )
        )
        version = dep.exact_version
        ident = hashlib.sha256(
            f"{ecosystem}:{dep.name}:{version or dep.requested}:{instance or file}".encode()
        ).hexdigest()[:24]
        if ident not in self.nodes:
            if len(self.nodes) >= self.limit:
                raise ValueError("Dependency graph component limit exceeded")
            self.nodes[ident] = {
                "id": ident,
                "kind": "package",
                "name": dep.name,
                "ecosystem": ecosystem,
                "version": version,
                "requested": dep.requested,
                "reference_kind": dep.reference_kind,
                "file": file,
                "instance": reference_text(instance),
                "roles": [],
                "contexts": [],
                "purl": PackageURL(
                    type="npm" if ecosystem == "npm" else "pypi",
                    namespace=dep.name.split("/")[0]
                    if dep.name.startswith("@")
                    else None,
                    name=dep.name.split("/")[-1]
                    if dep.name.startswith("@")
                    else dep.name,
                    version=version,
                ).to_string()
                if dep.reference_kind not in {"invalid", "unsupported", "local"}
                else None,
            }
        node = self.nodes[ident]
        if role not in node["roles"]:
            node["roles"].append(role)
        context = {
            "file": file,
            "line": line,
            "statement": statement,
            "requested": dep.requested,
            "declared_name": name,
            "extras": dep.contexts[0].extras if dep.contexts else [],
            "marker": dep.contexts[0].marker if dep.contexts else None,
        }
        if context not in node["contexts"]:
            node["contexts"].append(context)
        return ident

    def edge(self, source, target, relation="declared", role="direct", requested=""):
        key = (source, target, relation)
        if key not in self.edges and len(self.edges) >= self.limit * 8:
            raise ValueError("Dependency edge limit exceeded")
        if key not in self.edges:
            self.edges[key] = {
                "source": source,
                "target": target,
                "relation": relation,
                "roles": [],
                "requested": reference_text(requested)[:256],
            }
        if role not in self.edges[key]["roles"]:
            self.edges[key]["roles"].append(role)

    def finalize(self):
        # Resolve only references explicitly recorded by lockfiles. No registry-based resolver.
        by_name = defaultdict(list)
        for node in self.nodes.values():
            if node["kind"] == "package":
                by_name[(node["ecosystem"], node["name"])].append(node)
        for source, e, name, spec, role, file in self.pending:
            from .versions import satisfies

            candidates = [
                n
                for n in by_name[(e, name)]
                if n["version"] and satisfies(e, n["version"], str(spec)) is True
            ]
            candidates = [n for n in candidates if n["file"] == file] or candidates
            if len(candidates) == 1:
                self.edge(source, candidates[0]["id"], "lock_dependency", role, spec)
            else:
                self.issue(
                    file,
                    f"Unresolved lock relationship: {name}; no unique evidenced installed target.",
                )
        graph = nx.DiGraph()
        graph.add_nodes_from(self.nodes)
        manifest_roots = any(
            n.get("evidence_files")
            for n in self.nodes.values()
            if n["kind"] == "project"
        )
        graph.add_edges_from(
            (e["source"], e["target"])
            for e in self.edges.values()
            if not (manifest_roots and e["relation"] == "source_import")
        )
        roots = [n["id"] for n in self.nodes.values() if n["kind"] == "project"]
        dist = {}
        paths = {}
        for root in roots:
            for target, path in nx.single_source_shortest_path(
                graph, root, cutoff=32
            ).items():
                if target not in dist or len(path) - 1 < dist[target]:
                    dist[target] = len(path) - 1
                    paths[target] = path
        for n in self.nodes.values():
            n["depth"] = dist.get(n["id"])
            n["path"] = paths.get(n["id"], [])
        cycles = [
            sorted(c)
            for c in nx.strongly_connected_components(graph)
            if len(c) > 1 or any(graph.has_edge(n, n) for n in c)
        ]
        return {
            "schema_version": 1,
            "nodes": list(self.nodes.values()),
            "edges": list(self.edges.values()),
            "cycles": cycles[:100],
            "imports": self.imports,
            "issues": self.issues,
            "files": self.files,
            "limitations": [
                "Relationships come only from declarations/imports/lockfiles; this is not a package-manager resolver.",
                "Unreachable packages have unknown depth, not invented root relationships.",
            ],
        }
