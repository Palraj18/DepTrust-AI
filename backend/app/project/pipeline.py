"""Unified static-project pipeline reusing the original registry/advisory/owner writer."""

import asyncio
import json
from collections import deque
from contextlib import asynccontextmanager
from time import perf_counter

from starlette.concurrency import run_in_threadpool

from ..errors import InputError
from ..jobs.progress import progress
from ..ml.lifecycle import get_active_model
from ..ml.routes import capacity
from ..models import Context, Dependency, Ecosystem, Strategy
from ..operations.inference import public_prediction
from ..upstream import ScanBudget, scan_budget
from .intelligence import enrich, identity
from .parser import parse_project
from .versions import conflict_analysis, satisfies


class ProjectPipeline:
    def __init__(self, scanner, private_scans, settings):
        self.scanner = scanner
        self.private_scans = private_scans
        self.settings = settings
        self.capacity = asyncio.Semaphore(settings.project_active_scans)
        self.starts = deque()

    @asynccontextmanager
    async def admission(self):
        from time import monotonic

        now = monotonic()
        while self.starts and self.starts[0] < now - 60:
            self.starts.popleft()
        if self.capacity.locked() or len(self.starts) >= self.settings.scans_per_minute:
            raise InputError(
                "Project scanner admission limit reached.",
                code="project_busy",
                status=429,
            )
        self.starts.append(now)
        async with self.capacity:
            yield

    @asynccontextmanager
    async def reserved(self):
        yield

    async def run(
        self,
        user,
        files,
        options,
        *,
        kind="files",
        repository=None,
        archive=None,
        reserved=False,
    ):
        async with self.reserved() if reserved else self.admission():
            started = perf_counter()
            await progress("extracting_dependencies")
            graph = await run_in_threadpool(
                parse_project, files, options.get("aliases", []), self.settings
            )
            await progress(
                "dependency_graph_constructed",
                total=len(graph["nodes"]),
                increment=len(graph["nodes"]),
            )
            nodes = [n for n in graph["nodes"] if n["kind"] == "package"]
            unique = {}
            index_for = {}
            ordered = sorted(
                nodes,
                key=lambda n: (n["depth"] if n["depth"] is not None else 999, n["id"]),
            )
            for node in ordered:
                key = (
                    node["ecosystem"],
                    node["name"],
                    node.get("version") or node.get("requested", ""),
                )
                if key not in unique:
                    if len(unique) >= self.settings.max_dependencies:
                        continue
                    if node["reference_kind"] in {"local", "unsupported", "invalid"}:
                        dep = Dependency(
                            ecosystem=Ecosystem(node["ecosystem"]),
                            name=node["name"],
                            requested=node.get("requested", ""),
                            reference_kind=node["reference_kind"],
                            diagnostic="Non-registry or invalid reference was not followed.",
                        )
                    else:
                        dep = identity(
                            node["ecosystem"], node["name"], node.get("version") or ""
                        )
                        if not node.get("version"):
                            from ..parsers import npm_dependency, python_dependency

                            dep = (
                                npm_dependency(
                                    node["name"], node.get("requested", ""), "project"
                                )
                                if node["ecosystem"] == "npm"
                                else python_dependency(
                                    node["name"] + node.get("requested", ""), "project"
                                )
                            )
                    dep.contexts = [
                        Context(
                            source=c["file"],
                            line=c.get("line"),
                            declared_name=node["name"],
                            requested=c.get("requested", ""),
                            marker=c.get("marker"),
                            extras=c.get("extras", []),
                        )
                        for c in node.get("contexts", [])
                    ][:100]
                    unique[key] = dep
                    index_for[key] = len(unique) - 1
                node["result_index"] = index_for[key]
            source_text = json.dumps(
                {
                    "files": [
                        {"path": f["path"], "sha256": f["sha256"]}
                        for f in graph["files"]
                    ],
                    "repository": repository,
                },
                sort_keys=True,
            )
            report = await self.scanner.scan(
                list(unique.values()),
                source_type=kind,
                source_text=source_text,
                strategy=Strategy(options.get("strategy", "hybrid")),
                ai_generated_origin=options.get("ai_generated_origin", False),
            )
            report.scan_name = options.get("scan_name")
            report.schema_version = 2
            if report.strategy == Strategy.hybrid:
                await progress("ml_inference", total=len(report.results))
                if not capacity.locked():
                    async with capacity:
                        model = get_active_model()
                        for item in report.results:
                            if item.dependency.reference_kind not in {
                                "invalid",
                                "local",
                                "unsupported",
                            }:
                                item.ml = await public_prediction(
                                    self.scanner.osv.http.distributed_cache, model, item
                                )
                        await progress("ml_inference", increment=len(report.results))
                else:
                    for item in report.results:
                        item.ml = {
                            "schema_version": 1,
                            "state": "unavailable",
                            "reason": "Naming inference capacity reached.",
                        }
            await progress("generating_recommendations")
            token = scan_budget.set(ScanBudget(self.settings.max_scan_upstream_bytes))
            try:
                intelligence = (
                    await enrich(report, self.scanner, self.settings)
                    if report.strategy == Strategy.hybrid
                    else {"suggestions": [], "upgrades": [], "partial": False}
                )
            finally:
                scan_budget.reset(token)
            conflicts = conflict_analysis(graph)
            for node in nodes:
                index = node.get("result_index")
                if index is None:
                    node["security_state"] = "not_verified"
                    continue
                item = report.results[index]
                node["security_state"] = (
                    "reported_malicious"
                    if any(
                        a.reported_malicious for a in item.vulnerabilities.advisories
                    )
                    else "vulnerable"
                    if item.vulnerabilities.advisories
                    else "missing"
                    if item.registry.state == "not_found_public"
                    else "uncertain"
                    if item.partial_failure or item.registry.state == "unknown"
                    else "no_known_matches"
                )
                node["ml_state"] = (item.ml or {}).get("state")
            for node in nodes:
                if node.get("result_index") is None:
                    continue
                item = report.results[node["result_index"]]
                if item.registry.state in {"unsupported", "invalid"}:
                    node["security_state"] = "unsupported"
                elif item.registry.version_state == "not_found":
                    node["security_state"] = "version_missing"
                elif (
                    not item.dependency.exact_version
                    and node["security_state"] == "no_known_matches"
                ):
                    node["security_state"] = "version_unresolved"
            for upgrade in intelligence["upgrades"]:
                related = [
                    n for n in nodes if n.get("result_index") == upgrade["result_index"]
                ]
                constraints = [
                    e["requested"]
                    for e in graph["edges"]
                    if any(e["target"] == n["id"] for n in related)
                    and e.get("requested")
                ]
                compatibility = [
                    satisfies(
                        report.results[
                            upgrade["result_index"]
                        ].dependency.ecosystem.value,
                        upgrade["candidate_version"],
                        c,
                    )
                    for c in constraints
                ]
                upgrade["declared_constraint_compatible"] = (
                    all(compatibility)
                    if compatibility and None not in compatibility
                    else None
                )
                upgrade["dependency_paths"] = [n["path"] for n in related if n["path"]]
                graph_names = {n["id"]: n["name"] for n in graph["nodes"]}
                upgrade["dependency_path_labels"] = [
                    [graph_names.get(i, i) for i in n["path"]]
                    for n in related
                    if n["path"]
                ]
                upgrade["introduced_by"] = sorted(
                    {graph_names[n["path"][1]] for n in related if len(n["path"]) > 2}
                )
                upgrade["direct_or_transitive"] = sorted(
                    {
                        "unknown"
                        if n["depth"] is None
                        else "direct"
                        if n["depth"] == 1
                        else "transitive"
                        for n in related
                    }
                )
            unverified = sum("result_index" not in n for n in nodes)
            parse_partial = (
                bool(graph["issues"])
                or any(
                    str(i["classification"]).startswith("unresolved")
                    for i in graph["imports"]
                )
                or bool(repository and repository.get("partial"))
            )
            report.project = {
                "schema_version": 1,
                "scan_type": kind,
                "repository": repository,
                "archive": archive,
                "graph": graph,
                "conflicts": conflicts,
                "intelligence": intelligence,
                "coverage": {
                    "files_analyzed": len(graph["files"]),
                    "manifest_project_roots": sum(
                        n["kind"] == "project" and bool(n.get("evidence_files"))
                        for n in graph["nodes"]
                    ),
                    "monorepo_detected": sum(
                        n["kind"] == "project" and bool(n.get("evidence_files"))
                        for n in graph["nodes"]
                    )
                    > 1,
                    "components": len(nodes),
                    "assessed_unique_identities": len(report.results),
                    "verified_unique_identities": sum(
                        r.registry.state in {"exists", "not_found_public"}
                        and not r.registry.error
                        for r in report.results
                    ),
                    "unverified_components": unverified,
                    "unresolved_imports": sum(
                        str(i["classification"]).startswith("unresolved")
                        for i in graph["imports"]
                    ),
                    "partial": parse_partial
                    or bool(unverified)
                    or intelligence["partial"],
                    "source_retained": False,
                    "outbound_disclosure": "Only dependency ecosystem/name and exact version where known are sent to npm, PyPI and OSV. Public GitHub repository metadata/blobs are fetched from api.github.com only. No uploaded source is sent to AI services.",
                },
            }
            report.partial_failure |= report.project["coverage"]["partial"]
            report.limitations = [
                "Static bounded inventory and evidenced graph; no package installation or complete dependency resolution.",
                "No matching known advisory does not prove safety.",
                "Source imports alone do not identify installed versions.",
                "Experimental ML scores are naming-pattern indicators, never overall security probabilities.",
            ]
            if report.project["coverage"]["partial"]:
                report.warnings.append(
                    "Project coverage is partial. Review file/import limits and unresolved relationships."
                )
            report.processing_duration_ms = (perf_counter() - started) * 1000
            return await self.private_scans.save(user, report)
