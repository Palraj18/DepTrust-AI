"""Python AST and Tree-sitter JS/TS import extraction. No evaluated expressions."""

import ast
import re
import sys
from pathlib import PurePosixPath
from time import monotonic

import tree_sitter_javascript
import tree_sitter_typescript
from tree_sitter import Language, Parser

BUILTINS = {
    "assert",
    "async_hooks",
    "buffer",
    "child_process",
    "cluster",
    "console",
    "constants",
    "crypto",
    "dgram",
    "diagnostics_channel",
    "dns",
    "domain",
    "events",
    "fs",
    "http",
    "http2",
    "https",
    "inspector",
    "module",
    "net",
    "os",
    "path",
    "perf_hooks",
    "process",
    "punycode",
    "querystring",
    "readline",
    "repl",
    "sqlite",
    "stream",
    "string_decoder",
    "sys",
    "test",
    "timers",
    "tls",
    "trace_events",
    "tty",
    "url",
    "util",
    "v8",
    "vm",
    "wasi",
    "worker_threads",
    "zlib",
}

# Providers verified against the named projects' official install/import documentation.
PROVIDERS = {
    "PIL": ["Pillow"],
    "sklearn": ["scikit-learn"],
    "cv2": ["opencv-python", "opencv-python-headless", "opencv-contrib-python"],
    "yaml": ["PyYAML"],
    "bs4": ["beautifulsoup4"],
    "dateutil": ["python-dateutil"],
    "dotenv": ["python-dotenv"],
    "jwt": ["PyJWT", "jwt"],
    "requests": ["requests"],
    "httpx": ["httpx"],
    "numpy": ["numpy"],
    "pandas": ["pandas"],
    "flask": ["Flask"],
    "django": ["Django"],
    "fastapi": ["fastapi"],
    "pydantic": ["pydantic"],
    "pytest": ["pytest"],
    "sqlalchemy": ["SQLAlchemy"],
    "packaging": ["packaging"],
    "scipy": ["scipy"],
    "matplotlib": ["matplotlib"],
    "seaborn": ["seaborn"],
    "networkx": ["networkx"],
    "shap": ["shap"],
    "joblib": ["joblib"],
    "uvicorn": ["uvicorn"],
    "setuptools": ["setuptools"],
    "tomli": ["tomli"],
}


def local_python(paths):
    names = set()
    for path in paths:
        p = PurePosixPath(path)
        if p.suffix != ".py":
            continue
        parts = list(p.parts)
        if parts[0] == "src":
            parts = parts[1:]
        if parts:
            names.add(parts[0].removesuffix(".py"))
    return names


def external(
    builder,
    file,
    module,
    line,
    statement,
    local,
    aliases,
    type_only=False,
    language="python",
):
    if len(builder.imports) >= 5000:
        raise ValueError("Import observation limit exceeded")
    obs = {
        "file": file,
        "line": line,
        "module": module[:214],
        "type_only": type_only,
        "statement": statement[:250],
        "classification": "unresolved",
        "provider_candidates": [],
    }
    e = "PyPI" if language == "python" else "npm"
    name = module
    if language == "python":
        if len(module) > 214 or not re.fullmatch(
            r"\.*(?:[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)?", module
        ):
            obs.update(
                module="[invalid module reference redacted]",
                statement="Unsupported static module literal; no registry dependency inferred.",
                classification="unresolved_dynamic",
            )
            builder.observe(obs)
            return
        name = module.split(".")[0]
        if module.startswith(".") or name in local:
            obs["classification"] = "local"
        elif name in sys.stdlib_module_names or name == "__future__":
            obs["classification"] = "standard_library"
        else:
            candidates = PROVIDERS.get(name, [])
            obs["provider_candidates"] = candidates
            # A manifest declaring the same distribution is additional project evidence.
            declared = [
                n["name"]
                for n in builder.nodes.values()
                if n["kind"] == "package" and n["ecosystem"] == "PyPI"
            ]
            from packaging.utils import canonicalize_name

            matched = [
                n
                for n in declared
                if canonicalize_name(n)
                in {canonicalize_name(c) for c in candidates or [name]}
            ]
            if matched:
                name = matched[0]
                obs["classification"] = "external_manifest_mapping"
            elif len(candidates) == 1:
                name = candidates[0]
                obs["classification"] = "external_curated_mapping"
            else:
                obs["classification"] = "unresolved_distribution"
                obs["provider_candidates"] = candidates or [name]
    else:
        if module.startswith((".", "/", "#")) or any(
            module.startswith(a) for a in aliases
        ):
            obs["classification"] = "local_or_alias"
        elif module.startswith("node:") or module.split("/")[0] in BUILTINS:
            obs["classification"] = "standard_library"
        elif re.match(
            r"^(?:@[a-z0-9._-]+/[a-z0-9._-]+|[a-z0-9][a-z0-9._-]*)(?:/[A-Za-z0-9._/-]+)?$",
            module,
        ):
            name = (
                "/".join(module.split("/")[:2])
                if module.startswith("@")
                else module.split("/")[0]
            )
            obs["classification"] = "external"
        else:
            obs["module"] = "[unresolved reference redacted]"
            obs["statement"] = "Unresolved non-registry module reference"
    if obs["classification"].startswith("external"):
        candidates = [
            n
            for n in builder.nodes.values()
            if n["kind"] == "package"
            and n["ecosystem"] == e
            and n["name"].lower() == name.lower()
        ]
        distinct = {(n.get("version"), n["id"]) for n in candidates}
        # Attach to a unique evidenced package instance; otherwise retain an unversioned declaration.
        ident = (
            candidates[0]["id"]
            if len(distinct) == 1
            else builder.package(
                e,
                name,
                file=file,
                instance="source:" + name,
                role="type_only" if type_only else "direct",
                line=line,
                statement=obs["statement"],
            )
        )
        if candidates and len(distinct) == 1:
            builder.nodes[ident]["contexts"].append(
                {
                    "file": file,
                    "line": line,
                    "statement": obs["statement"],
                    "requested": "",
                }
            )
        builder.edge(
            builder.root("source-project"),
            ident,
            "source_import",
            "type_only" if type_only else "direct",
        )
        obs["component_id"] = ident
    builder.observe(obs)


def python_source(builder, path, text, paths, aliases):
    tree = ast.parse(text, filename="uploaded.py", type_comments=True)
    local = local_python(paths)
    imports = set()
    functions = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for item in node.names:
                if item.name == "importlib":
                    imports.add(item.asname or "importlib")
        if (
            isinstance(node, ast.ImportFrom)
            and node.module == "importlib"
            and node.level == 0
        ):
            functions.update(
                a.asname or a.name for a in node.names if a.name == "import_module"
            )
    bound = {
        n.id
        for n in ast.walk(tree)
        if isinstance(n, ast.Name) and isinstance(n.ctx, (ast.Store, ast.Del))
    }
    bound.update(n.arg for n in ast.walk(tree) if isinstance(n, ast.arg))
    bound.update(
        n.name
        for n in ast.walk(tree)
        if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef))
    )
    imports -= bound
    functions -= bound
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for item in node.names:
                external(
                    builder,
                    path,
                    item.name,
                    node.lineno,
                    "import " + item.name,
                    local,
                    aliases,
                )
        elif isinstance(node, ast.ImportFrom):
            module = "." * node.level + (node.module or "")
            external(
                builder,
                path,
                module,
                node.lineno,
                "from " + module + " import " + ", ".join(n.name for n in node.names),
                local,
                aliases,
            )
        elif isinstance(node, ast.Call):
            f = node.func
            recognized = (
                isinstance(f, ast.Name)
                and f.id in functions | ({"__import__"} - bound)
                or isinstance(f, ast.Attribute)
                and f.attr == "import_module"
                and isinstance(f.value, ast.Name)
                and f.value.id in imports
            )
            if recognized:
                if (
                    node.args
                    and isinstance(node.args[0], ast.Constant)
                    and isinstance(node.args[0].value, str)
                ):
                    external(
                        builder,
                        path,
                        node.args[0].value,
                        node.lineno,
                        "static dynamic import " + node.args[0].value,
                        local,
                        aliases,
                    )
                else:
                    builder.observe(
                        {
                            "file": path,
                            "line": node.lineno,
                            "classification": "unresolved_dynamic",
                            "statement": "Dynamic import expression was not evaluated.",
                        }
                    )


def js_source(builder, path, text, language, aliases, deadline):
    grammar = (
        tree_sitter_javascript.language()
        if language == "javascript"
        else tree_sitter_typescript.language_tsx()
        if PurePosixPath(path).suffix == ".tsx"
        else tree_sitter_typescript.language_typescript()
    )
    parser = Parser(Language(grammar))
    source = text.encode("utf-8")
    tree = parser.parse(
        lambda offset, point: source[offset : offset + 4096],
        progress_callback=lambda *state: monotonic() > deadline,
    )
    if tree is None:
        raise ValueError("Source parsing deadline exceeded")
    if tree.root_node.has_error:
        builder.issue(
            path,
            "Syntax errors were found; only structurally recognized imports were extracted.",
            "",
            kind="partial_parse",
        )
    scan = [tree.root_node]
    shadowed_require = False
    while scan:
        candidate = scan.pop()
        if candidate.type in {"variable_declarator", "function_declaration"}:
            bound = candidate.child_by_field_name("name")
            if bound and bound.text == b"require":
                shadowed_require = True
        if candidate.type in {
            "function_declaration",
            "function_expression",
            "arrow_function",
            "method_definition",
        }:
            args = candidate.child_by_field_name("parameters")
            if args and re.search(rb"\brequire\b", args.text):
                shadowed_require = True
        scan.extend(candidate.named_children)
    stack = [tree.root_node]
    visited = 0
    while stack:
        node = stack.pop()
        visited += 1
        if visited > 100000 or monotonic() > deadline:
            raise ValueError("Syntax tree limit exceeded")
        module = None
        type_only = False
        if node.type in {"import_statement", "export_statement"}:
            module = node.child_by_field_name("source")
            type_only = node.text.lstrip().startswith(
                (b"import type ", b"export type ")
            )
        elif node.type == "call_expression":
            function = node.child_by_field_name("function")
            if function and function.text in {
                b"require",
                b"import",
                b"require.resolve",
            }:
                args = node.child_by_field_name("arguments")
                values = args.named_children if args else []
                if shadowed_require and function.text in {
                    b"require",
                    b"require.resolve",
                }:
                    builder.observe(
                        {
                            "file": path,
                            "line": node.start_point.row + 1,
                            "classification": "unresolved_shadowed",
                            "statement": "A locally bound require may shadow the Node loader; no registry dependency inferred.",
                        }
                    )
                elif values and values[0].type == "string":
                    module = values[0]
                else:
                    builder.observe(
                        {
                            "file": path,
                            "line": node.start_point.row + 1,
                            "classification": "unresolved_dynamic",
                            "statement": "Dynamic import/require expression was not evaluated.",
                        }
                    )
        if module:
            raw = module.text.decode("utf-8")
            name = raw[1:-1]
            if "\\" in name:
                builder.issue(
                    path,
                    "Escaped module literals need manual review.",
                    node.start_point.row + 1,
                )
            else:
                external(
                    builder,
                    path,
                    name,
                    node.start_point.row + 1,
                    ("import type " if type_only else "module import ") + name,
                    set(),
                    aliases,
                    type_only,
                    language,
                )
        stack.extend(reversed(node.named_children))


def parse_source(builder, file, paths, aliases, deadline):
    path = file["path"]
    extension = PurePosixPath(path).suffix.lower()
    language = file.get("language", "auto")
    if language == "auto":
        language = (
            "python"
            if extension == ".py"
            else "typescript"
            if extension in {".ts", ".tsx", ".mts", ".cts"}
            else "javascript"
        )
    if language == "python":
        python_source(builder, path, file["content"], paths, aliases)
    else:
        js_source(builder, path, file["content"], language, aliases, deadline)
