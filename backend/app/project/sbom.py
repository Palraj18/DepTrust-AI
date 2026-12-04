"""CycloneDX1.6 JSON with bundled official schemas; no network schema resolution."""

import base64
import json
from functools import lru_cache
from pathlib import Path
from uuid import uuid4

from jsonschema import Draft7Validator, FormatChecker
from referencing import Registry, Resource

from ..models import utcnow

SCHEMAS = Path(__file__).with_name("schemas")


@lru_cache(maxsize=1)
def validator():
    registry = Registry()
    main = None
    for p in SCHEMAS.glob("*.json"):
        schema = json.loads(p.read_text(encoding="utf-8"))
        registry = registry.with_resource(schema["$id"], Resource.from_contents(schema))
        if p.name == "bom-1.6.schema.json":
            main = schema
    return Draft7Validator(main, registry=registry, format_checker=FormatChecker())


def generate(report):
    graph = (report.project or {}).get("graph")
    components = []
    edges = {}
    root = "scan:" + str(report.scan_id)
    if graph:
        for node in graph["nodes"]:
            if node["kind"] != "package" or node.get("reference_kind") in {
                "invalid",
                "unsupported",
                "local",
            }:
                continue
            item = {
                "type": "library",
                "bom-ref": node["id"],
                "name": node["name"],
                "scope": "optional"
                if "optional" in node.get("roles", [])
                else "required",
                "properties": [
                    {
                        "name": "deptrust:version_evidence",
                        "value": "resolved/declared exact"
                        if node.get("version")
                        else "unresolved declaration; no installed version inferred",
                    },
                    {"name": "deptrust:file", "value": node.get("file", "")},
                    {
                        "name": "deptrust:roles",
                        "value": ",".join(node.get("roles", [])),
                    },
                ],
            }
            if node.get("version"):
                item["version"] = node["version"]
            if node.get("purl"):
                item["purl"] = node["purl"]
            if node.get("declared_license"):
                item["licenses"] = [{"license": {"name": node["declared_license"]}}]
                item["properties"].append(
                    {
                        "name": "deptrust:license_source",
                        "value": "Unverified lockfile declaration",
                    }
                )
            integrity = node.get("declared_integrity", "")
            if integrity:
                try:
                    algorithm, value = integrity.split("-", 1)
                    raw = base64.b64decode(value, validate=True)
                    sizes = {"sha1": 20, "sha256": 32, "sha384": 48, "sha512": 64}
                    if algorithm in sizes and len(raw) == sizes[algorithm]:
                        item["hashes"] = [
                            {
                                "alg": {
                                    "sha1": "SHA-1",
                                    "sha256": "SHA-256",
                                    "sha384": "SHA-384",
                                    "sha512": "SHA-512",
                                }[algorithm],
                                "content": raw.hex(),
                            }
                        ]
                        item["properties"].append(
                            {
                                "name": "deptrust:hash_source",
                                "value": "Declared lockfile integrity; package bytes were not downloaded",
                            }
                        )
                except ValueError:
                    pass
            components.append(item)
            edges[node["id"]] = set()
        project_ids = {n["id"] for n in graph["nodes"] if n["kind"] == "project"}
        for node in graph["nodes"]:
            if node["kind"] == "project":
                components.append(
                    {"type": "application", "bom-ref": node["id"], "name": node["name"]}
                )
                edges[node["id"]] = set()
        edges[root] = project_ids
        for edge in graph["edges"]:
            if edge["source"] in edges and edge["target"] in edges:
                edges[edge["source"]].add(edge["target"])
    else:
        # Legacy manual/manifest reports contain declared direct dependencies only.
        from packageurl import PackageURL

        edges[root] = set()
        for i, result in enumerate(report.results):
            dep = result.dependency
            ident = f"legacy:{i}"
            item = {"type": "library", "bom-ref": ident, "name": dep.name}
            if dep.exact_version:
                item["version"] = dep.exact_version
            if dep.reference_kind not in {"invalid", "unsupported", "local"}:
                item["purl"] = PackageURL(
                    type="npm" if dep.ecosystem.value == "npm" else "pypi",
                    namespace=dep.name.split("/")[0]
                    if dep.name.startswith("@")
                    else None,
                    name=dep.name.split("/")[-1]
                    if dep.name.startswith("@")
                    else dep.name,
                    version=dep.exact_version,
                ).to_string()
            components.append(item)
            edges[root].add(ident)
            edges[ident] = set()
    coverage = (report.project or {}).get("coverage", {})
    bom = {
        "$schema": "http://cyclonedx.org/schema/bom-1.6.schema.json",
        "bomFormat": "CycloneDX",
        "specVersion": "1.6",
        "serialNumber": "urn:uuid:" + str(uuid4()),
        "version": 1,
        "metadata": {
            "timestamp": utcnow().isoformat(),
            "component": {
                "type": "application",
                "bom-ref": root,
                "name": report.scan_name or "DepTrust scan " + str(report.scan_id)[:8],
            },
            "tools": {
                "components": [
                    {"type": "application", "name": "DepTrust AI", "version": "0.7.0"}
                ]
            },
            "properties": [
                {"name": "deptrust:scan_id", "value": str(report.scan_id)},
                {
                    "name": "deptrust:observed_at",
                    "value": report.scanned_at.isoformat(),
                },
                {
                    "name": "deptrust:coverage",
                    "value": json.dumps(coverage, sort_keys=True),
                },
                {
                    "name": "deptrust:limitations",
                    "value": "Declared/lock-evidenced inventory only; source imports have no inferred installed version. No full package-manager resolution, installation or execution.",
                },
            ],
        },
        "components": components,
        "dependencies": [
            {"ref": ref, "dependsOn": sorted(targets)} for ref, targets in edges.items()
        ],
    }
    validator().validate(bom)
    return bom
