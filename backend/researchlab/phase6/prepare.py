"""Create parent/family-disjoint synthetic examples from verified listed references."""

import asyncio
import hashlib
import json
import random
from collections import Counter

import httpx
from sklearn.model_selection import GroupShuffleSplit

from backend.app.config import ROOT, Settings
from backend.app.ml.features import (
    ANCHORS,
    FEATURES,
    VERSION,
    extract,
    family,
    normalize,
)
from backend.app.models import ManualPackage, Strategy, utcnow
from backend.app.parsers import parse_manual
from backend.app.service import Scanner
from backend.app.upstream import SafeHTTP

OUT = ROOT / "research/phase6"
RAW = ROOT / "datasets/phase6"
SEED = 42
# Original manually curated factual identities; registry documents are used only for identity verification.
NPM_SEEDS = [
    "react",
    "react-dom",
    "lodash",
    "express",
    "axios",
    "typescript",
    "vite",
    "vue",
    "next",
    "nuxt",
    "svelte",
    "angular",
    "rxjs",
    "webpack",
    "rollup",
    "esbuild",
    "babel",
    "eslint",
    "prettier",
    "jest",
    "vitest",
    "mocha",
    "chai",
    "sinon",
    "ava",
    "tap",
    "nyc",
    "c8",
    "ts-node",
    "tsx",
    "zod",
    "yup",
    "joi",
    "ajv",
    "immer",
    "redux",
    "zustand",
    "jotai",
    "recoil",
    "mobx",
    "pinia",
    "xstate",
    "mitt",
    "nanoid",
    "uuid",
    "ulid",
    "cuid",
    "dayjs",
    "moment",
    "luxon",
    "date-fns",
    "chalk",
    "kleur",
    "picocolors",
    "debug",
    "pino",
    "winston",
    "bunyan",
    "loglevel",
    "dotenv",
    "cross-env",
    "commander",
    "yargs",
    "minimist",
    "cac",
    "inquirer",
    "prompts",
    "enquirer",
    "execa",
    "cross-spawn",
    "shelljs",
    "rimraf",
    "glob",
    "fast-glob",
    "chokidar",
    "watchpack",
    "semver",
    "minimatch",
    "picomatch",
    "ignore",
    "fs-extra",
    "graceful-fs",
    "mkdirp",
    "tar",
    "yauzl",
    "yazl",
    "adm-zip",
    "archiver",
    "sharp",
    "jimp",
    "canvas",
    "postcss",
    "autoprefixer",
    "tailwindcss",
    "sass",
    "less",
    "stylus",
    "lucide-react",
    "three",
    "recharts",
    "d3",
    "echarts",
    "chart.js",
    "socket.io",
    "ws",
    "fastify",
    "koa",
    "hapi",
    "restify",
    "cors",
    "helmet",
    "morgan",
    "cookie",
    "body-parser",
    "jsonwebtoken",
    "jose",
    "bcrypt",
    "bcryptjs",
    "argon2",
    "passport",
    "oauth",
    "oauth2-server",
    "multer",
    "formidable",
    "busboy",
    "undici",
    "node-fetch",
    "got",
    "ky",
    "superagent",
    "supertest",
    "cheerio",
    "jsdom",
    "linkedom",
    "parse5",
    "sanitize-html",
    "dompurify",
    "marked",
    "markdown-it",
    "prismjs",
    "highlight.js",
    "katex",
    "mathjax",
    "puppeteer",
    "playwright",
    "selenium-webdriver",
    "@radix-ui/react-dialog",
    "@radix-ui/react-select",
    "@tanstack/react-query",
    "@tanstack/react-table",
    "@supabase/supabase-js",
    "@types/node",
    "@types/react",
    "@babel/core",
    "@babel/parser",
    "@vitejs/plugin-react",
    "@sveltejs/kit",
    "@angular/core",
    "@angular/router",
    "@nestjs/core",
    "@nestjs/common",
    "@emotion/react",
    "@emotion/styled",
    "@mui/material",
    "@mui/icons-material",
    "@testing-library/react",
    "@testing-library/dom",
]


def mutations(ecosystem, name):
    rng = random.Random(
        SEED + int(hashlib.sha256((ecosystem + name).encode()).hexdigest()[:12], 16)
    )
    prefix, leaf = name.rsplit("/", 1) if "/" in name else ("", name)
    candidates = set()
    for _ in range(80):
        i = rng.randrange(len(leaf))
        op = rng.randrange(4)
        if op == 0 and len(leaf) > 3:
            value = leaf[:i] + leaf[i + 1 :]
        elif op == 1:
            value = leaf[:i] + leaf[i] + leaf[i:]
        elif op == 2 and i + 1 < len(leaf):
            value = leaf[:i] + leaf[i + 1] + leaf[i] + leaf[i + 2 :]
        else:
            value = leaf[:i] + rng.choice("abcdefghijklmnopqrstuvwxyz") + leaf[i + 1 :]
        try:
            value = normalize(ecosystem, (prefix + "/" if prefix else "") + value)
            if value != name:
                candidates.add(value)
        except ValueError:
            continue
    return sorted(
        candidates, key=lambda value: hashlib.sha256(value.encode()).hexdigest()
    )


async def acquire():
    OUT.mkdir(parents=True, exist_ok=True)
    RAW.mkdir(parents=True, exist_ok=True)
    prior = json.loads(
        (ROOT / "research/results/registry_revalidation.json").read_text()
    )
    seeds = [
        ("PyPI", r["name"]) for r in prior["items"] if r["current_state"] == "exists"
    ] + [("npm", n) for n in NPM_SEEDS]
    records = []
    settings = Settings(_env_file=None, max_concurrency=4)
    async with httpx.AsyncClient(
        timeout=10, trust_env=False, follow_redirects=False
    ) as client:
        scanner = Scanner(SafeHTTP(client, settings), settings)
        for start in range(0, len(seeds), 60):
            deps = parse_manual(
                [
                    ManualPackage(ecosystem=e, name=n)
                    for e, n in seeds[start : start + 60]
                ],
                settings,
            )
            report = await scanner.scan(
                deps,
                source_type="manual",
                source_text="phase6 public naming reference verification",
                strategy=Strategy.registry_only,
                ai_generated_origin=False,
            )
            for result in report.results:
                records.append(
                    {
                        "ecosystem": result.dependency.ecosystem.value,
                        "name": result.dependency.name,
                        "registry_state": result.registry.state,
                        "error": result.registry.error,
                        "evidence": [
                            e.model_dump(mode="json") for e in result.registry.evidence
                        ],
                    }
                )
            print("Verified reference batch", start, flush=True)
    (RAW / "verified_references.json").write_text(
        json.dumps(records, indent=2), encoding="utf-8"
    )
    inventory = {
        "acquired_at": utcnow().isoformat(),
        "sources": [
            {
                "source": "Trend Micro MIT observations + own current registry identity checks",
                "revision": "92cc9f6ad9aa77daae858865c1df1edaa67df8ab",
                "license_notice": "research/results/TRENDMICRO_LICENSE.txt",
            },
            {
                "source": "Manually curated npm factual identities + public registry identity checks",
                "license": "Original DepTrust seed selection; registry package-name facts, not redistributed upstream descriptions/code.",
            },
            {
                "source": "Synthetic variants",
                "license": "Original deterministic DepTrust generator; not observed attacks or hallucinations.",
            },
        ],
        "reviewed_not_used": [
            "Historical Trend Micro and Names Can Hurt labels: unsuitable for the earlier joint-split task.",
            "USENIX GitHub individual metadata lists available, but code/data license ambiguity and historical labels remain; complete 9.9 GB archive not acquired.",
            "OpenSSF/OSV malicious reports concern a different target; no matched benign cohort.",
            "No external typosquatting corpus with independently established rights/labels was required for this synthetic task.",
        ],
        "requested_references": len(seeds),
        "verification_states": dict(Counter(r["registry_state"] for r in records)),
        "reference_digest": hashlib.sha256(
            (RAW / "verified_references.json").read_bytes()
        ).hexdigest(),
    }
    (OUT / "source_inventory.json").write_text(
        json.dumps(inventory, indent=2), encoding="utf-8"
    )


def prepare():
    records = json.loads((RAW / "verified_references.json").read_text())
    originals = sorted(
        {
            (r["ecosystem"], normalize(r["ecosystem"], r["name"]))
            for r in records
            if r["registry_state"] == "exists"
        }
    )
    anchor_families = {family(e, n) for e in ANCHORS for n in ANCHORS[e]}
    originals = [(e, n) for e, n in originals if family(e, n) not in anchor_families]
    blocked = {(e, n) for e in ANCHORS for n in ANCHORS[e]} | set(originals)
    variants = {}
    collisions = 0
    for e, name in originals:
        for variant in mutations(e, name):
            key = (e, variant)
            if key in blocked or key in variants:
                collisions += 1
                continue
            variants[key] = (name, family(e, name))
            if (
                sum(
                    parent == name and group.startswith(e + ":")
                    for parent, group in variants.values()
                )
                >= 2
            ):
                break
    rows = [
        {
            "ecosystem": e,
            "name": n,
            "parent": n,
            "family": family(e, n),
            "label": 0,
            "origin": "registry_listed_original",
        }
        for e, n in originals
    ]
    rows += [
        {
            "ecosystem": e,
            "name": n,
            "parent": p,
            "family": f,
            "label": 1,
            "origin": "generated_variant",
        }
        for (e, n), (p, f) in sorted(variants.items())
    ]
    groups = [r["family"] for r in rows]
    split = GroupShuffleSplit(n_splits=1, test_size=0.3, random_state=SEED)
    train, rest = next(split.split(rows, groups=groups))
    split2 = GroupShuffleSplit(n_splits=1, test_size=0.5, random_state=SEED + 1)
    val_local, test_local = next(split2.split(rest, groups=[groups[i] for i in rest]))
    indices = {
        "train": list(map(int, train)),
        "validation": [int(rest[i]) for i in val_local],
        "test": [int(rest[i]) for i in test_local],
    }
    for part, indexes in indices.items():
        for i in indexes:
            rows[i]["split"] = part
    family_sets = {
        part: {rows[i]["family"] for i in indexes} for part, indexes in indices.items()
    }
    assert not (
        family_sets["train"] & family_sets["test"]
        or family_sets["train"] & family_sets["validation"]
        or family_sets["test"] & family_sets["validation"]
    )
    assert len({(r["ecosystem"], r["name"]) for r in rows}) == len(rows)
    assert all(family(r["ecosystem"], r["parent"]) not in anchor_families for r in rows)
    for row in rows:
        extract(row["ecosystem"], row["name"])
    dataset = {
        "version": "synthetic-naming-v1",
        "seed": SEED,
        "target": "generated naming variant versus unaltered registry-listed reference",
        "rows": rows,
    }
    (RAW / "dataset.json").write_text(json.dumps(dataset, indent=2), encoding="utf-8")
    summary = {
        "version": dataset["version"],
        "seed": SEED,
        "target": dataset["target"],
        "rows": len(rows),
        "reference_parents": len(originals),
        "families": len(set(groups)),
        "collisions_excluded": collisions,
        "duplicate_names": 0,
        "family_overlap": 0,
        "anchor_family_overlap": 0,
        "features": list(FEATURES),
        "feature_version": VERSION,
        "anchors": ANCHORS,
        "dataset_sha256": hashlib.sha256(
            (RAW / "dataset.json").read_bytes()
        ).hexdigest(),
        "splits": {
            p: {
                "rows": len(ids),
                "families": len(family_sets[p]),
                "classes": dict(Counter(str(rows[i]["label"]) for i in ids)),
                "ecosystems": dict(Counter(rows[i]["ecosystem"] for i in ids)),
            }
            for p, ids in indices.items()
        },
        "limitations": [
            "Synthetic labels describe generation process, not malware, real typosquatting intent or historical AI hallucination.",
            "A registry-listed reference is not a benign label; generated variants can also be registered.",
            "All parent/prefix/scope families and their variants stay together. Independent frozen anchor families never occur as samples.",
            "Current registry status is acquisition eligibility only and is not a predictive feature. No metadata absence is imputed as zero.",
        ],
    }
    (OUT / "dataset_audit.json").write_text(
        json.dumps(summary, indent=2), encoding="utf-8"
    )
    (OUT / "split_manifest.json").write_text(
        json.dumps(
            [
                {
                    "ecosystem": r["ecosystem"],
                    "name": r["name"],
                    "parent": r["parent"],
                    "family": r["family"],
                    "split": r["split"],
                    "label": r["label"],
                }
                for r in rows
            ],
            indent=2,
        ),
        encoding="utf-8",
    )
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--acquire", action="store_true")
    args = parser.parse_args()
    if args.acquire:
        asyncio.run(acquire())
    prepare()
