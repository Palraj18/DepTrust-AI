"""Documented bounded manifest/lock subsets, preserving unsupported syntax as coverage gaps."""

import re
import tomllib
from pathlib import PurePosixPath

from packaging.requirements import Requirement
from packaging.utils import canonicalize_name

from .safety import depth_check, json_data, yaml_data

SECTIONS = {
    "dependencies": "direct",
    "devDependencies": "development",
    "optionalDependencies": "optional",
    "peerDependencies": "peer",
}


def add_npm(g, root, deps, path, role="direct"):
    if not isinstance(deps, dict):
        raise TypeError("Dependency declarations must be a mapping")
    for name, spec in deps.items():
        if not isinstance(spec, str):
            g.issue(path, f"Unsupported dependency declaration for {name}")
            continue
        ident = g.package(
            "npm",
            name,
            spec,
            path,
            instance="declared:" + str(PurePosixPath(path).parent) + ":" + name,
            role=role,
        )
        g.edge(root, ident, "declared", role, spec)


def py_spec(value):
    if value in {"*", ""}:
        return ""
    if value.startswith("^"):
        v = value[1:]
        parts = [int(x) for x in v.split(".")]
        pivot = next((i for i, x in enumerate(parts) if x), len(parts) - 1)
        upper = parts.copy()
        upper[pivot] += 1
        for i in range(pivot + 1, len(upper)):
            upper[i] = 0
        return ">=" + v + ",<" + ".".join(map(str, upper))
    if value.startswith("~") and not value.startswith("~="):
        v = value[1:]
        p = v.split(".")
        return (
            ">=" + v + ",<" + str(int(p[0]) + 1)
            if len(p) == 1
            else ">=" + v + ",<" + p[0] + "." + str(int(p[1]) + 1)
        )
    if value[0].isdigit():
        return "==" + value
    return value


def add_python(g, root, name, spec, path, role="direct", line=None):
    if name.lower() == "python":
        return
    if isinstance(spec, dict):
        if any(k in spec for k in ["path", "git", "url", "file"]):
            g.issue(path, f"External/local reference for {name} was not followed.")
            return
        if spec.get("python") or spec.get("platform"):
            g.issue(
                path,
                f"Python/platform condition for {name} needs target-environment review; no environment was assumed.",
            )
        if spec.get("extras"):
            name += "[" + ",".join(str(e) for e in spec["extras"]) + "]"
        marker = spec.get("markers")
        spec = str(spec.get("version", "")) + (";" + str(marker) if marker else "")
    if not isinstance(spec, str):
        g.issue(path, f"Unsupported Python declaration for {name}")
        return
    ident = g.package(
        "PyPI",
        canonicalize_name(name),
        py_spec(spec),
        path,
        instance="declared:" + str(PurePosixPath(path).parent) + ":" + name,
        role=role,
        line=line,
    )
    g.edge(root, ident, "declared", role, py_spec(spec))


def python_requirements(g, path, lines, role="direct", root=None):
    root = root or g.project_root(path, "PyPI")
    for number, line in enumerate(lines, 1):
        line = re.sub(r"\s+#.*$", "", line).strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith(("-", ".", "/", "\\")):
            g.issue(
                path,
                "Requirement directives/local references are not followed.",
                number,
            )
            continue
        try:
            req = Requirement(line)
            if req.url:
                g.issue(path, "Direct URL requirements are not fetched.", number)
                continue
            spec = str(req.specifier) + (";" + str(req.marker) if req.marker else "")
            add_python(
                g,
                root,
                req.name
                + ("[" + ",".join(sorted(req.extras)) + "]" if req.extras else ""),
                spec,
                path,
                role,
                number,
            )
        except ValueError:
            g.issue(
                path,
                "Unsupported PEP508 requirement; no dependency was silently inferred.",
                number,
            )


def npm_lock(g, path, data):
    version = data.get("lockfileVersion", 1)
    if version not in {1, 2, 3}:
        raise ValueError("Supported npm lockfile versions:1,2,3")
    root = g.project_root(path, "npm", data.get("name"))
    instances = {}
    objects = {}
    links = {}
    if version in {2, 3}:
        entries = data.get("packages", {})
        if not isinstance(entries, dict):
            raise ValueError("Invalid npm packages mapping")
        for loc, item in entries.items():
            if not isinstance(item, dict):
                continue
            if not loc:
                for section, role in SECTIONS.items():
                    add_npm(g, root, item.get(section, {}), path, role)
                continue
            if item.get("link"):
                links[loc] = item.get("resolved", "")
                continue
            if "node_modules/" not in loc:
                workspace = g.project_root(
                    str(PurePosixPath(path).parent / loc / "package.json"),
                    "npm",
                    item.get("name") or PurePosixPath(loc).name,
                )
                g.nodes[workspace]["lock_workspace_evidence"] = path
                if item.get("version"):
                    g.nodes[workspace]["declared_version"] = item["version"]
                instances[loc] = workspace
                objects[loc] = item
                continue
            name = item.get("name") or loc.rsplit("node_modules/", 1)[-1]
            if not item.get("version"):
                g.issue(path, f"Unversioned lock instance: {name}")
                continue
            ident = g.package(
                "npm",
                name,
                item["version"],
                path,
                instance=loc,
                role="development"
                if item.get("dev")
                else "optional"
                if item.get("optional")
                else "resolved",
            )
            instances[loc] = ident
            objects[loc] = item
            if isinstance(item.get("integrity"), str):
                g.nodes[ident]["declared_integrity"] = item["integrity"][:1024]
            if isinstance(item.get("license"), str):
                g.nodes[ident]["declared_license"] = item["license"][:120]
    else:

        def visit(entries, parent=""):
            for name, item in entries.items():
                if not isinstance(item, dict) or not item.get("version"):
                    continue
                loc = (
                    parent + "/node_modules/" + name
                    if parent
                    else "node_modules/" + name
                )
                ident = g.package(
                    "npm", name, item["version"], path, instance=loc, role="resolved"
                )
                instances[loc] = ident
                objects[loc] = item
                if not parent:
                    g.edge(root, ident, "lock_root_entry", "unknown")
                visit(item.get("dependencies", {}), loc)

        visit(data.get("dependencies", {}))
        g.issue(
            path,
            "npm v1 top-level entries do not independently establish directness without package.json.",
        )

    for location, target_path in links.items():
        if target_path in instances:
            instances[location] = instances[target_path]
        else:
            g.issue(path, "Unresolved workspace link in npm lockfile.")

    def nearest(loc, name):
        current = loc
        while current:
            key = current + "/node_modules/" + name
            if key in instances:
                return instances[key]
            current = (
                current.rsplit("/node_modules/", 1)[0]
                if "/node_modules/" in current
                else ""
            )
        return instances.get("node_modules/" + name)

    for loc, item in objects.items():
        source = instances[loc]
        for section, role in [
            ("dependencies", "transitive"),
            ("requires", "transitive"),
            ("optionalDependencies", "optional"),
            ("peerDependencies", "peer"),
        ]:
            deps = item.get(section, {})
            if not isinstance(deps, dict):
                continue
            for name, spec in deps.items():
                if isinstance(spec, dict):
                    spec = spec.get("version", "")
                target = nearest(loc, name)
                if target:
                    g.edge(source, target, "lock_dependency", role, str(spec))
                else:
                    g.issue(path, f"Unresolved lock relationship: {name}.")
    return version


def descriptor_name(value):
    value = value.strip().strip("\"'")
    pos = value.find("@", 1) if value.startswith("@") else value.find("@")
    return (value[:pos], value[pos + 1 :]) if pos > 0 else (value, "")


def yarn_lock(g, path, text):
    if re.search(r"^__metadata:", text, re.MULTILINE):
        data = yaml_data(text)
        meta = data.get("__metadata", {})
        version = meta.get("version")
        if version not in {4, 5, 6, 7, 8}:
            raise ValueError("Unsupported modern Yarn metadata version")
        entries = {k: v for k, v in data.items() if k != "__metadata"}
    else:
        entries = {}
        key = None
        sub = None
        for line in text.splitlines():
            if not line.strip() or line.lstrip().startswith("#"):
                continue
            if not line.startswith(" ") and line.endswith(":"):
                key = line[:-1]
                entries[key] = {}
                sub = None
            elif key and re.match(r"^  version\s+", line):
                entries[key]["version"] = line.split(None, 1)[1].strip('"')
            elif key and line.strip() in {"dependencies:", "optionalDependencies:"}:
                sub = line.strip()[:-1]
                entries[key][sub] = {}
            elif key and sub and line.startswith("    "):
                match = re.match(r'\s+("[^"]+"|\S+)\s+"?([^"\n]+)"?$', line)
                if match:
                    entries[key][sub][match[1].strip('"')] = match[2]
                else:
                    g.issue(path, "Unsupported Yarn Classic dependency line.")
        version = "Classic1"
    for selectors, item in entries.items():
        if not isinstance(item, dict) or not isinstance(item.get("version"), str):
            g.issue(path, "Unsupported/unversioned Yarn locator.")
            continue
        name, _ = descriptor_name(str(selectors).split(",")[0])
        v = item["version"]
        locator = str(item.get("resolution", selectors))
        if re.search(r"://|git\+|(?:workspace|portal|link|file|patch):", locator):
            ident = g.package(
                "npm",
                name,
                "",
                path,
                instance="unsupported-yarn:" + str(len(g.nodes)),
                role="unknown",
            )
            g.nodes[ident].update(
                reference_kind="unsupported",
                purl=None,
                requested="[non-registry reference redacted]",
            )
            g.issue(
                path,
                "Non-registry Yarn locator was not fetched or treated as a registry installation.",
            )
            continue
        ident = g.package(
            "npm", name, v, path, instance=str(selectors), role="resolved"
        )
        for section, role in [
            ("dependencies", "transitive"),
            ("optionalDependencies", "optional"),
            ("peerDependencies", "peer"),
        ]:
            for n, spec in item.get(section, {}).items():
                spec = str(spec).removeprefix("npm:")
                g.pending.append((ident, "npm", n, spec, role, path))
    g.issue(
        path,
        "Yarn installed graph root/directness requires a companion package.json; complex patch/portal locators are not resolved.",
    )
    return version


def pnpm_lock(g, path, data):
    version = str(data.get("lockfileVersion", ""))
    if version not in {"6", "6.0", "9", "9.0"}:
        raise ValueError("Supported pnpm lockfile formats:6 and9")
    records = data.get("snapshots", data.get("packages", {}))
    lookup = {}
    for loc, item in records.items():
        descriptor = loc.lstrip("/")
        base = descriptor.split("(", 1)[0]
        name, v = descriptor_name(base)
        if not v:
            g.issue(path, "Unsupported pnpm locator.")
            continue
        ident = g.package("npm", name, v, path, instance=loc, role="resolved")
        lookup[loc] = ident

    def target(name, spec):
        ref = spec.get("version", "") if isinstance(spec, dict) else str(spec)
        keys = [name + "@" + ref, "/" + name + "@" + ref]
        return next((lookup[k] for k in keys if k in lookup), None)

    for loc, item in records.items():
        if loc not in lookup or not isinstance(item, dict):
            continue
        for section, role in [
            ("dependencies", "transitive"),
            ("optionalDependencies", "optional"),
        ]:
            for name, spec in item.get(section, {}).items():
                found = target(name, spec)
                if found:
                    g.edge(lookup[loc], found, "lock_dependency", role, str(spec))
                else:
                    g.issue(path, f"Unresolved pnpm dependency: {name}")
    for importer, item in data.get("importers", {".": data}).items():
        virtual = str(PurePosixPath(path).parent / importer / "package.json")
        root = g.project_root(virtual, "npm")
        for section, role in SECTIONS.items():
            for name, spec in item.get(section, {}).items():
                found = target(name, spec)
                request = spec.get("specifier", "") if isinstance(spec, dict) else ""
                if found:
                    g.edge(root, found, "lock_importer", role, request)
                else:
                    g.issue(path, f"Unresolved workspace/importer dependency: {name}")
    return version


def python_lock(g, path, data, kind):
    if kind == "Pipfile.lock":
        if data.get("_meta", {}).get("pipfile-spec") != 6:
            raise ValueError("Supported Pipfile.lock specification:6")
        root = g.project_root(path, "PyPI")
        for section, role in [("default", "direct"), ("develop", "development")]:
            for name, item in data.get(section, {}).items():
                if isinstance(item, dict):
                    add_python(g, root, name, item, path, role)
        g.issue(
            path,
            "Pipfile.lock records pinned sets but not authoritative transitive edges/directness.",
        )
        return str(data.get("_meta", {}).get("pipfile-spec", "unknown"))
    if kind == "poetry.lock":
        version = str(data.get("metadata", {}).get("lock-version", ""))
        if version not in {"1.1", "2.0", "2.1"}:
            raise ValueError("Supported Poetry lock versions:1.1,2.0,2.1")
    else:
        version = str(data.get("version", ""))
        if version != "1":
            raise ValueError("Supported uv lock version:1")
    for number, item in enumerate(data.get("package", [])):
        name = item.get("name")
        v = item.get("version")
        source = item.get("source", {})
        if not name or not v:
            g.issue(path, "Unversioned Python lock record.")
            continue
        if isinstance(source, dict) and (
            any(k in source for k in ["git", "url"])
            or source.get("type") in {"git", "url", "file", "directory"}
        ):
            ident = g.package(
                "PyPI", name, "", path, instance=f"{kind}:{number}", role="unknown"
            )
            g.nodes[ident].update(
                reference_kind="unsupported",
                purl=None,
                requested="[non-registry reference redacted]",
            )
            g.issue(path, "Non-registry Python lock source was not followed.")
            continue
        if isinstance(source, dict) and any(
            k in source for k in ["virtual", "editable", "directory"]
        ):
            ident = g.project_root(path, "PyPI", name)
        else:
            ident = g.package(
                "PyPI", name, v, path, instance=f"{kind}:{number}", role="resolved"
            )
        sections = [
            ("dependencies", "transitive"),
            ("optional-dependencies", "optional"),
            ("dev-dependencies", "development"),
        ]
        for section, role in sections:
            deps = item.get(section, [] if kind == "uv.lock" else {})
            if (
                kind == "uv.lock"
                and section != "dependencies"
                and isinstance(deps, dict)
            ):
                deps = [r for group in deps.values() for r in group]
            if isinstance(deps, list):
                for row in deps:
                    if isinstance(row, dict) and row.get("name"):
                        g.pending.append(
                            (
                                ident,
                                "PyPI",
                                canonicalize_name(row["name"]),
                                ("==" + row["version"] if row.get("version") else "")
                                + (
                                    ";" + str(row["marker"])
                                    if row.get("marker")
                                    else ""
                                ),
                                role,
                                path,
                            )
                        )
            elif isinstance(deps, dict):
                for n, spec in deps.items():
                    if isinstance(spec, dict):
                        condition = spec.get("markers")
                        if spec.get("python") or spec.get("platform"):
                            g.issue(
                                path,
                                "Conditional lock dependency needs target-environment review.",
                            )
                        spec = str(spec.get("version", "")) + (
                            ";" + str(condition) if condition else ""
                        )
                    if isinstance(spec, str):
                        g.pending.append(
                            (
                                ident,
                                "PyPI",
                                canonicalize_name(n),
                                py_spec(spec),
                                role,
                                path,
                            )
                        )
                    else:
                        g.issue(
                            path,
                            "Complex Poetry dependency alternatives are unresolved.",
                        )
    return version


def parse_manifest(g, file):
    path = file["path"]
    text = file["content"]
    name = PurePosixPath(path).name.lower()
    format_version = None
    if name == "package.json":
        data = json_data(text)
        root = g.project_root(path, "npm", data.get("name"))
        if data.get("version"):
            g.nodes[root]["declared_version"] = str(data["version"])
        for section, role in SECTIONS.items():
            add_npm(g, root, data.get(section, {}), path, role)
        if data.get("workspaces"):
            g.nodes[root]["workspace_patterns"] = data["workspaces"]
    elif name in {"package-lock.json", "npm-shrinkwrap.json"}:
        format_version = npm_lock(g, path, json_data(text))
    elif name == "yarn.lock":
        format_version = yarn_lock(g, path, text)
    elif name == "pnpm-lock.yaml":
        format_version = pnpm_lock(g, path, yaml_data(text))
    elif name == "pipfile.lock":
        format_version = python_lock(g, path, json_data(text), "Pipfile.lock")
    elif name in {"poetry.lock", "uv.lock"}:
        format_version = python_lock(g, path, depth_check(tomllib.loads(text)), name)
    elif name in {"pyproject.toml", "pipfile"}:
        data = depth_check(tomllib.loads(text))
        project = data.get("project", {})
        root = g.project_root(path, "PyPI", project.get("name"))
        if name == "pipfile":
            for section, role in [
                ("packages", "direct"),
                ("dev-packages", "development"),
            ]:
                for n, spec in data.get(section, {}).items():
                    add_python(g, root, n, spec, path, role)
        else:
            python_requirements(g, path, project.get("dependencies", []), root=root)
            for deps in project.get("optional-dependencies", {}).values():
                python_requirements(g, path, deps, "optional", root)
            for deps in data.get("dependency-groups", {}).values():
                if all(isinstance(d, str) for d in deps):
                    python_requirements(g, path, deps, "development", root)
                else:
                    g.issue(path, "Dependency-group includes are not expanded.")
            poetry = data.get("tool", {}).get("poetry", {})
            for n, spec in poetry.get("dependencies", {}).items():
                add_python(g, root, n, spec, path)
            for record in poetry.get("group", {}).values():
                for n, spec in record.get("dependencies", {}).items():
                    add_python(g, root, n, spec, path, "development")
            if project.get("dynamic"):
                g.issue(path, "Dynamic project metadata is not executed or inferred.")
    elif name.startswith("requirements") and name.endswith(".txt"):
        python_requirements(g, path, text.splitlines())
    elif name in {"tsconfig.json", "jsconfig.json"}:
        return {"configuration": json_data(text)}
    else:
        raise ValueError("Unsupported manifest name")
    return {"format_version": format_version}


def reconcile(g):
    # Match declared roots to closest actual lock instances; never invent resolved versions.
    for edge in list(g.edges.values()):
        if edge["relation"] != "declared":
            continue
        node = g.nodes[edge["target"]]
        folder = str(PurePosixPath(node["file"]).parent)
        candidates = [
            n
            for n in g.nodes.values()
            if n["kind"] == "package"
            and n["ecosystem"] == node["ecosystem"]
            and n["name"] == node["name"]
            and n.get("version")
            and n["id"] != node["id"]
            and str(PurePosixPath(n["file"]).parent) == folder
            and not n.get("instance", "").startswith("declared:")
        ]
        if node["ecosystem"] == "npm":
            root_instances = [
                n
                for n in candidates
                if n.get("instance") == "node_modules/" + node["name"]
            ]
            if root_instances:
                candidates = root_instances
        if len(candidates) == 1:
            target = candidates[0]
            target["contexts"].extend(node["contexts"])
            g.edge(
                edge["source"],
                target["id"],
                "manifest_lock",
                edge["roles"][0],
                edge["requested"],
            )
            g.edges.pop((edge["source"], edge["target"], edge["relation"]), None)
            if not any(
                e["target"] == node["id"] or e["source"] == node["id"]
                for e in g.edges.values()
            ):
                g.nodes.pop(node["id"], None)
        elif any(
            PurePosixPath(f["path"]).parent == PurePosixPath(node["file"]).parent
            and ("lock" in f["path"] or "shrinkwrap" in f["path"])
            for f in g.files
        ):
            g.issue(
                node["file"],
                f"No unique lock entry for declared {node['name']}; installed version remains unresolved.",
            )


def connect_workspaces(g):
    import fnmatch

    for root in list(g.nodes.values()):
        if root["kind"] != "project":
            continue
        patterns = root.get("workspace_patterns", [])
        if isinstance(patterns, dict):
            patterns = patterns.get("packages", [])
        if not isinstance(patterns, list):
            continue
        base = PurePosixPath(root["file"]).parent
        for child in list(g.nodes.values()):
            if child["kind"] != "project" or child["id"] == root["id"]:
                continue
            try:
                relative = str(PurePosixPath(child["file"]).parent.relative_to(base))
            except ValueError:
                continue
            if any(
                isinstance(p, str) and fnmatch.fnmatchcase(relative, p)
                for p in patterns
            ):
                g.edge(root["id"], child["id"], "workspace", "workspace")
    for edge in list(g.edges.values()):
        if edge["relation"] != "declared":
            continue
        node = g.nodes[edge["target"]]
        if node.get("reference_kind") != "local":
            continue
        matches = [
            n
            for n in g.nodes.values()
            if n["kind"] == "project" and n["name"] == node["name"]
        ]
        if len(matches) == 1:
            g.edge(
                edge["source"],
                matches[0]["id"],
                "workspace_dependency",
                edge["roles"][0],
                edge["requested"],
            )
            g.edges.pop((edge["source"], edge["target"], edge["relation"]), None)
            if not any(
                e["source"] == node["id"] or e["target"] == node["id"]
                for e in g.edges.values()
            ):
                g.nodes.pop(node["id"], None)
