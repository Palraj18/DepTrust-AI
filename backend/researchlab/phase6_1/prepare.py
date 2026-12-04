"""Bounded factual registry acquisition and reproducible, family-disjoint synthetic data."""

import asyncio
import hashlib
import heapq
import json
import random
import re
from collections import Counter
from itertools import combinations
from urllib.parse import quote

import httpx
from sklearn.model_selection import GroupShuffleSplit

from backend.app.config import ROOT
from backend.app.ml.features import ANCHORS, family, normalize
from backend.app.models import utcnow

OUT = ROOT / "research/phase6_1"
RAW = ROOT / "datasets/phase6_1"
SEED = 6101
TOPICS = [
    "testing",
    "database",
    "cli",
    "parser",
    "css",
    "http",
    "security",
    "stream",
    "math",
    "build",
    "typescript",
    "validation",
]
OPERATIONS = [
    "insertion",
    "deletion",
    "substitution",
    "transposition",
    "repetition",
    "lookalike",
    "separator",
    "suffix",
    "combination",
]
HELDOUT = ["prefix", "token_replacement"]


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, ensure_ascii=True), encoding="utf-8")


async def bounded_json(client, url, params=None):
    async with client.stream("GET", url, params=params) as response:
        if response.status_code != 200:
            return None
        body = bytearray()
        async for chunk in response.aiter_bytes():
            body.extend(chunk)
            if len(body) > 5_242_880:
                return None
        return json.loads(body)


async def acquire():
    RAW.mkdir(parents=True, exist_ok=True)
    old = json.loads((ROOT / "datasets/phase6/dataset.json").read_text())["rows"]
    excluded = {r["family"] for r in old} | {
        family(e, n) for e in ANCHORS for n in ANCHORS[e]
    }
    sources = []
    references = []
    async with httpx.AsyncClient(
        timeout=45,
        trust_env=False,
        follow_redirects=False,
        headers={"User-Agent": "DepTrust/0.6.1 bounded-name-research"},
    ) as client:
        # Single official index stream, no package archives. Reservoir chosen by stable hash,
        # not download popularity or label. Persist only selected factual names.
        heap = []
        decoded = 0
        count = 0
        digest = hashlib.sha256()
        async with client.stream(
            "GET", "https://pypi.org/simple/", headers={"Accept": "text/html"}
        ) as response:
            response.raise_for_status()
            async for line in response.aiter_lines():
                encoded = line.encode()
                decoded += len(encoded)
                digest.update(encoded)
                if decoded > 100_000_000:
                    raise ValueError("Official index exceeded bounded metadata budget")
                match = re.search(r">([^<>]+)</a>", line)
                if not match:
                    continue
                try:
                    name = normalize("PyPI", match[1])
                except ValueError:
                    continue
                if family("PyPI", name) in excluded:
                    continue
                count += 1
                priority = int(
                    hashlib.sha256((str(SEED) + name).encode()).hexdigest(), 16
                )
                item = (-priority, name)
                if len(heap) < 2400:
                    heapq.heappush(heap, item)
                elif item > heap[0]:
                    heapq.heapreplace(heap, item)
        sources.append(
            {
                "url": "https://pypi.org/simple/",
                "decoded_bytes": decoded,
                "eligible_names_seen": count,
                "stream_sha256": digest.hexdigest(),
                "rights": "Official factual name observations only; no descriptions/code or third-party ranked dataset copied. PSF API terms reviewed.",
            }
        )
        pool = [name for _, name in sorted(heap, reverse=True)]
        semaphore = asyncio.Semaphore(4)

        async def verify(name):
            async with semaphore:
                try:
                    data = await bounded_json(
                        client, f"https://pypi.org/pypi/{quote(name, safe='')}/json"
                    )
                    if (
                        data
                        and data.get("info", {}).get("version")
                        and normalize("PyPI", data["info"]["name"]) == name
                    ):
                        return {
                            "ecosystem": "PyPI",
                            "name": name,
                            "registry_state": "exists",
                            "source": "official_index_and_json",
                        }
                except (httpx.HTTPError, ValueError, KeyError):
                    return None
            return None

        for start in range(0, len(pool), 100):
            batch = await asyncio.gather(
                *(verify(n) for n in pool[start : start + 100])
            )
            references.extend(r for r in batch if r)
            print("Verified PyPI", len(references), flush=True)
            if len(references) >= 1100:
                references = references[:1100]
                break
        for topic in TOPICS:
            data = await bounded_json(
                client,
                "https://registry.npmjs.org/-/v1/search",
                {"text": topic, "size": 250},
            )
            if not data:
                continue
            sources.append(
                {
                    "url": "https://registry.npmjs.org/-/v1/search",
                    "query": topic,
                    "returned": len(data.get("objects", [])),
                }
            )
            for row in data.get("objects", []):
                package = row.get("package", {})
                try:
                    name = normalize("npm", package["name"])
                    if family("npm", name) not in excluded and package.get("version"):
                        references.append(
                            {
                                "ecosystem": "npm",
                                "name": name,
                                "registry_state": "exists",
                                "source": "official_registry_search",
                                "query": topic,
                            }
                        )
                except (KeyError, ValueError):
                    continue
            await asyncio.sleep(0.2)
    unique = {(r["ecosystem"], r["name"]): r for r in references}
    ordered = sorted(
        unique.values(),
        key=lambda r: hashlib.sha256((r["ecosystem"] + r["name"]).encode()).hexdigest(),
    )
    counts = Counter()
    ecosystems = Counter()
    chosen = []
    for row in ordered:
        f = family(row["ecosystem"], row["name"])
        if counts[f] >= 6 or ecosystems[row["ecosystem"]] >= 1100:
            continue
        counts[f] += 1
        ecosystems[row["ecosystem"]] += 1
        chosen.append(row)
    payload = {
        "acquired_at": utcnow().isoformat(),
        "sources": sources,
        "references": chosen,
        "license_scope": "Original factual registry observations/name selection and original synthetic transformations; upstream code/descriptions not reused. No blanket upstream package-license claim.",
        "third_party_top_pypi_not_used": "No explicit dataset license found; ranked corpus not acquired/reused.",
    }
    write(RAW / "verified_references.json", payload)
    print("Acquired references", dict(ecosystems), flush=True)


def transform(ecosystem, name, operation, seed=SEED):
    rng = random.Random(str(seed) + name + operation)
    scope, leaf = name.rsplit("/", 1) if "/" in name else ("", name)
    p = rng.randrange(len(leaf))
    ch = leaf[p]
    if operation == "insertion":
        new = leaf[:p] + rng.choice("abcdefghijklmnopqrstuvwxyz") + leaf[p:]
    elif operation == "deletion":
        new = leaf[:p] + leaf[p + 1 :]
    elif operation == "substitution":
        new = leaf[:p] + rng.choice("abcdefghijklmnopqrstuvwxyz") + leaf[p + 1 :]
    elif operation == "transposition":
        new = leaf[:p] + leaf[p : p + 2][::-1] + leaf[p + 2 :]
    elif operation == "repetition":
        new = leaf[:p] + ch + leaf[p:]
    elif operation == "lookalike":
        new = (
            leaf[:p]
            + {"o": "0", "l": "1", "i": "1", "e": "3", "s": "5", "a": "4"}.get(ch, "l")
            + leaf[p + 1 :]
        )
    elif operation == "separator":
        new = leaf[:p] + ("_" if ecosystem == "PyPI" else "-") + leaf[p:]
    elif operation == "suffix":
        new = leaf + rng.choice(["-extra", "-utils", "-core"])
    elif operation == "combination":
        new = leaf + rng.choice(["-helper", "-kit", "-tools"])
    elif operation == "prefix":
        new = rng.choice(["easy-", "super-", "new-"]) + leaf
    elif operation == "token_replacement":
        new = re.split("[-_.]", leaf)[0] + "-adapter"
    else:
        raise ValueError("Unknown transformation")
    return normalize(ecosystem, scope + "/" + new if scope else new)


def prepare():
    snapshot = json.loads((RAW / "verified_references.json").read_text())
    refs = snapshot["references"]
    originals = {(r["ecosystem"], r["name"]) for r in refs}
    old = json.loads((ROOT / "datasets/phase6/dataset.json").read_text())["rows"]
    forbidden = {(r["ecosystem"], r["name"]) for r in old} | {
        (e, n) for e in ANCHORS for n in ANCHORS[e]
    }
    seen = originals | forbidden
    rows = []
    hold = []
    rejected = 0
    for ref in refs:
        e, n = ref["ecosystem"], ref["name"]
        group = family(e, n)
        variants = []
        ops = sorted(
            OPERATIONS, key=lambda op: hashlib.sha256((n + op).encode()).hexdigest()
        )
        for op in ops:
            try:
                candidate = transform(e, n, op)
            except ValueError:
                continue
            if (e, candidate) in seen:
                rejected += 1
                continue
            seen.add((e, candidate))
            variants.append((candidate, op))
            if len(variants) == 2:
                break
        if len(variants) != 2:
            continue
        base = {
            "ecosystem": e,
            "parent": n,
            "family": group,
            "seed": SEED,
            "source": ref["source"],
        }
        rows.append({**base, "name": n, "label": 0, "transformation": "original"})
        rows.extend(
            {**base, "name": c, "label": 1, "transformation": op} for c, op in variants
        )
        for op in HELDOUT:
            try:
                c = transform(e, n, op)
            except ValueError:
                continue
            if (e, c) in seen:
                continue
            seen.add((e, c))
            hold.append({**base, "name": c, "label": 1, "transformation": op})
    groups = [r["family"] for r in rows]
    indexes = list(range(len(rows)))
    dev, test = next(
        GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=SEED).split(
            indexes, groups=groups
        )
    )
    a, v = next(
        GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=SEED + 1).split(
            dev, groups=[groups[i] for i in dev]
        )
    )
    train = dev[a]
    val = dev[v]
    ca, th = next(
        GroupShuffleSplit(n_splits=1, test_size=0.5, random_state=SEED + 2).split(
            val, groups=[groups[i] for i in val]
        )
    )
    for split, ids in [
        ("train", train),
        ("calibration", val[ca]),
        ("validation", val[th]),
        ("test", test),
    ]:
        for i in ids:
            rows[i]["split"] = split
    test_groups = {rows[i]["family"] for i in test}
    hold = [r for r in hold if r["family"] in test_groups]
    # Transformation OOD includes the same held-out original cohort, never training families.
    hold += [r.copy() for r in rows if r["split"] == "test" and r["label"] == 0]
    write(
        RAW / "dataset.json",
        {
            "version": "synthetic-naming-v2",
            "rows": rows,
            "heldout_transformations": hold,
        },
    )
    digest = hashlib.sha256((RAW / "dataset.json").read_bytes()).hexdigest()
    audit = {
        "version": "synthetic-naming-v2",
        "target": "generated naming variant versus unaltered registry-listed reference",
        "rows": len(rows),
        "families": len(set(groups)),
        "parents": sum(r["label"] == 0 for r in rows),
        "seed": SEED,
        "dataset_sha256": digest,
        "reference_sha256": hashlib.sha256(
            (RAW / "verified_references.json").read_bytes()
        ).hexdigest(),
        "collisions_excluded": rejected,
        "duplicate_names": len(rows) - len({(r["ecosystem"], r["name"]) for r in rows}),
        "phase6_family_overlap": len(set(groups) & {r["family"] for r in old}),
        "family_overlap": sum(
            len(
                {r["family"] for r in rows if r["split"] == a}
                & {r["family"] for r in rows if r["split"] == b}
            )
            for a, b in combinations(["train", "calibration", "validation", "test"], 2)
        ),
        "heldout_transformation_types": HELDOUT,
        "heldout_transformation_rows": len(hold),
        "transformation_distribution": dict(Counter(r["transformation"] for r in rows)),
        "splits": {
            s: {
                "rows": sum(r["split"] == s for r in rows),
                "families": len({r["family"] for r in rows if r["split"] == s}),
                "classes": dict(Counter(r["label"] for r in rows if r["split"] == s)),
                "ecosystems": dict(
                    Counter(r["ecosystem"] for r in rows if r["split"] == s)
                ),
            }
            for s in ["train", "calibration", "validation", "test"]
        },
        "limitations": [
            "Synthetic transformations are not observed hallucinations or malicious intent.",
            "Registry-listed originals are not benign labels; variants can also be registered.",
            "Official-index sample and query-selected npm sample have different selection biases.",
            "Prefix/scope grouping cannot guarantee all semantic dependence is removed.",
            "Metadata presence/status is excluded from predictors.",
        ],
    }
    write(OUT / "dataset_audit.json", audit)
    write(OUT / "split_manifest.json", rows)
    write(
        OUT / "source_inventory.json",
        {k: v for k, v in snapshot.items() if k != "references"},
    )
    print(json.dumps(audit, indent=2))


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--acquire", action="store_true")
    args = parser.parse_args()
    if args.acquire:
        asyncio.run(acquire())
    prepare()
