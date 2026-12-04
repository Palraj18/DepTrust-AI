"""Parse declarations as text only. No installer, resolver, imports, or URL reads."""

import json
import re

from packaging.requirements import InvalidRequirement, Requirement
from packaging.utils import canonicalize_name
from packaging.version import InvalidVersion, Version

from .config import Settings
from .errors import InputError
from .models import Context, Dependency, Ecosystem, ManualPackage

NPM_NAME = re.compile(r"(?:@[a-z0-9][a-z0-9._-]*/)?[a-z0-9][a-z0-9._-]*\Z", re.ASCII)
PYPI_NAME = re.compile(r"[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?\Z", re.ASCII)
SEMVER = re.compile(
    r"(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)"
    r"(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?"
    r"(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?\Z", re.ASCII
)
SECTIONS = ("dependencies", "devDependencies", "optionalDependencies", "peerDependencies")


def valid_name(ecosystem: Ecosystem, name: str) -> bool:
    if ecosystem == Ecosystem.npm:
        return len(name) <= 214 and bool(NPM_NAME.fullmatch(name))
    return len(name) <= 256 and bool(PYPI_NAME.fullmatch(name))


def canonical_name(ecosystem: Ecosystem, name: str) -> str:
    return str(canonicalize_name(name)) if ecosystem == Ecosystem.pypi else name


def exact_npm_version(value: str) -> bool:
    match = SEMVER.fullmatch(value)
    if not match:
        return False
    pre = match.group(4)
    return not pre or all(not (p.isdigit() and len(p) > 1 and p[0] == "0") for p in pre.split("."))


def redact_reference(value: str) -> str:
    # Unsupported paths, URLs, includes and directives may contain credentials.
    # Preserve their type/context, never echo their arbitrary contents.
    return "[unsupported reference redacted]"


def npm_dependency(name: str, requested: str, source: str) -> Dependency:
    context = Context(source=source, declared_name=name, requested=requested)
    kind = "unversioned"
    exact = None
    diagnostic = None
    if requested.startswith("npm:"):
        alias = re.fullmatch(r"npm:(@[^/]+/[^@]+|[^@]+)(?:@(.*))?", requested)
        if alias:
            name, requested = alias.group(1), alias.group(2) or ""
        else:
            kind, diagnostic = "unsupported", "Malformed npm registry alias; no target was fetched."
    if not valid_name(Ecosystem.npm, name):
        kind, diagnostic = "invalid", "Invalid or unsupported public npm package name."
        name = "[invalid name redacted]"
        context.declared_name = name
    elif len(requested) > 256:
        kind, diagnostic = "invalid", "Dependency version/reference is too long."
    elif diagnostic is None:
        if re.search(r"[:/\\]", requested):
            kind = "local" if requested.startswith(("file:", "link:", "workspace:", ".", "\\")) else "unsupported"
            diagnostic = "Local, workspace, VCS and direct URL references are not fetched."
        elif exact_npm_version(requested):
            kind, exact = "exact", requested
        elif not requested:
            kind = "unversioned"
        elif re.fullmatch(r"[A-Za-z0-9.*+~^<>=| -]+", requested, flags=re.ASCII):
            kind = "range"
        else:
            kind, diagnostic = "invalid", "Invalid or unsupported npm version expression."
    if kind in {"local", "unsupported", "invalid"}:
        context.requested = redact_reference(context.requested)
        requested = redact_reference(requested)
    # Invalid URL-shaped names are not retained verbatim either.
    if "://" in name or "\\" in name or "\n" in name or "\r" in name:
        name = "[invalid name redacted]"
        context.declared_name = name
    return Dependency(
        ecosystem=Ecosystem.npm, name=name, requested=requested, exact_version=exact,
        reference_kind=kind, contexts=[context], diagnostic=diagnostic
    )


def python_dependency(line: str, source: str, line_number: int | None = None) -> Dependency:
    if len(line.encode("utf-8")) > 8192:
        raise InputError(f"Requirement at line {line_number or 1} exceeds the 8 KiB declaration limit.",
                         code="declaration_too_large", status=413)
    if line.startswith(("-", ".", "/", "\\")) or re.match(r"(?:https?|git|file|ssh|hg|svn)[:+]", line):
        return Dependency(
            ecosystem=Ecosystem.pypi, name="[unsupported requirement]",
            requested=redact_reference(line), reference_kind="unsupported",
            diagnostic="Includes, options, paths, editable requirements and URLs are not followed.",
            contexts=[Context(source=source, line=line_number,
                              declared_name="[unsupported requirement]", requested=redact_reference(line))],
        )
    try:
        req = Requirement(line)
    except (InvalidRequirement, RecursionError):
        raise InputError(f"Invalid Python requirement at line {line_number or 1}; check PEP 508 syntax.") from None
    name = str(canonicalize_name(req.name))
    if not valid_name(Ecosystem.pypi, name):
        raise InputError(f"Invalid Python package name at line {line_number or 1}.")
    specs = list(req.specifier)
    kind = "range" if specs else "unversioned"
    exact = None
    diagnostic = None
    if req.url:
        kind, diagnostic = "unsupported", "Direct requirement URLs are not fetched."
    elif len(specs) == 1 and specs[0].operator == "==" and "*" not in specs[0].version:
        try:
            exact = str(Version(specs[0].version))
            kind = "exact"
        except InvalidVersion:
            kind, diagnostic = "invalid", "Invalid exact Python version."
    elif any(s.operator == "===" for s in specs):
        kind, diagnostic = "unsupported", "Arbitrary equality (===) is unsupported for version verification."
    requested = redact_reference(req.url or str(req.specifier)) if kind in {"unsupported", "invalid"} else str(req.specifier)
    return Dependency(
        ecosystem=Ecosystem.pypi, name=name, requested=requested, exact_version=exact,
        reference_kind=kind, diagnostic=diagnostic,
        contexts=[Context(source=source, line=line_number, declared_name=req.name,
                          requested=requested, extras=sorted(req.extras), marker=str(req.marker) if req.marker else None)],
    )


def deduplicate(entries: list[Dependency], settings: Settings) -> list[Dependency]:
    if len(entries) > settings.max_dependencies:
        raise InputError(f"At most {settings.max_dependencies} dependency declarations are permitted.", code="dependency_limit", status=413)
    grouped: dict[tuple, Dependency] = {}
    for entry in entries:
        # Different pins/ranges remain different assessment units; retain every declaration.
        key = (entry.ecosystem, entry.name, entry.requested, entry.reference_kind)
        if key in grouped:
            grouped[key].contexts.extend(entry.contexts)
        else:
            grouped[key] = entry
    return list(grouped.values())


def parse_manual(packages: list[ManualPackage], settings: Settings) -> list[Dependency]:
    entries = []
    for i, item in enumerate(packages):
        if item.ecosystem == Ecosystem.npm:
            entries.append(npm_dependency(item.name, (item.version or "").strip(), f"manual[{i}]"))
            continue
        if not valid_name(item.ecosystem, item.name):
            entries.append(Dependency(
                ecosystem=item.ecosystem, name="[invalid name redacted]", requested="",
                reference_kind="invalid", diagnostic="Invalid Python distribution name.",
                contexts=[Context(source=f"manual[{i}]", declared_name="[invalid name redacted]", requested="")],
            ))
            continue
        spec = (item.version or "").strip()
        if spec and re.match(r"^[0-9v]", spec):
            spec = "==" + spec
        entries.append(python_dependency(item.name + spec, f"manual[{i}]"))
    return deduplicate(entries, settings)


def parse_manifest(kind: str, content: str, settings: Settings) -> list[Dependency]:
    try:
        encoded_size = len(content.encode("utf-8"))
    except UnicodeError:
        raise InputError("Manifest must contain valid UTF-8 text.", code="invalid_encoding") from None
    if encoded_size > settings.max_manifest_bytes:
        raise InputError("Manifest exceeds the configured byte limit.", code="manifest_too_large", status=413)
    entries: list[Dependency] = []

    def append_entry(entry: Dependency) -> None:
        entries.append(entry)
        if len(entries) > settings.max_dependencies:
            raise InputError(f"At most {settings.max_dependencies} dependency declarations are permitted.",
                             code="dependency_limit", status=413)
    if kind == "package.json":
        def unique_pairs(pairs):
            result = {}
            for key, value in pairs:
                if key in result:
                    raise InputError("Duplicate JSON object keys are not permitted.", code="malformed_manifest")
                result[key] = value
            return result

        def reject_constant(_):
            raise InputError("Non-finite JSON constants are not permitted.", code="malformed_manifest")

        try:
            doc = json.loads(content, object_pairs_hook=unique_pairs, parse_constant=reject_constant)
        except (json.JSONDecodeError, RecursionError, ValueError) as exc:
            line = getattr(exc, "lineno", None)
            raise InputError(f"Malformed package.json{f' at line {line}' if line else ''}.", code="malformed_manifest") from None
        if not isinstance(doc, dict):
            raise InputError("package.json must contain an object.", code="malformed_manifest")
        for section in SECTIONS:
            group = doc.get(section, {})
            if not isinstance(group, dict):
                raise InputError(f"{section} must be an object of package names and string versions.")
            for name, spec in group.items():
                if not isinstance(spec, str):
                    raise InputError(f"{section} version declarations must be strings.")
                append_entry(npm_dependency(name, spec.strip(), section))
    elif kind == "requirements.txt":
        continuation = ""
        first_line = 1
        for number, raw in enumerate(content.splitlines(), 1):
            text = raw.strip()
            if not continuation:
                first_line = number
            if text.endswith("\\"):
                continuation += text[:-1] + " "
                continue
            text = continuation + text
            continuation = ""
            if not text or text.startswith("#"):
                continue
            text = re.split(r"\s+#", text, maxsplit=1)[0].strip()
            hashes = re.findall(r"\s+--hash=(\S+)", text)
            if hashes:
                for value in hashes:
                    algorithm, _, digest = value.partition(":")
                    lengths = {"sha256": 64, "sha384": 96, "sha512": 128}
                    if algorithm not in lengths or not re.fullmatch(r"[a-fA-F0-9]{" + str(lengths[algorithm]) + "}", digest):
                        raise InputError(f"Invalid hash option at line {first_line}.")
                text = re.sub(r"\s+--hash=\S+", "", text)
            append_entry(python_dependency(text, kind, first_line))
        if continuation:
            raise InputError("Unfinished requirements continuation.")
    else:
        raise InputError("Unsupported manifest type.")
    if not entries:
        raise InputError("No supported dependency declarations or unsupported-reference diagnostics were found.")
    return deduplicate(entries, settings)
