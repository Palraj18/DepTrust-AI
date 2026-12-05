"""Reacquire only pinned, bounded text artifacts; never execute downloaded content."""

import hashlib
import json
import struct
import zlib
from pathlib import Path

import httpx

from backend.app.config import ROOT

OUT = ROOT / "research/phase9/discovery"
ZENODO = (
    "https://zenodo.org/api/records/14676377/files/Artifacts_Submission.zip/content"
)


def bounded(client, url, limit, byte_range=None):
    headers = {"Accept-Encoding": "identity"}
    if byte_range:
        headers["Range"] = byte_range
    with client.stream("GET", url, headers=headers) as response:
        response.raise_for_status()
        if byte_range and (
            response.status_code != 206
            or not response.headers.get("Content-Range", "").startswith("bytes ")
        ):
            raise ValueError("Range not honored; refuse to read archive body")
        data = bytearray()
        for chunk in response.iter_bytes(8192):
            if len(data) + len(chunk) > limit:
                raise ValueError("Download exceeds predeclared byte cap")
            data.extend(chunk)
        return bytes(data)


def central_directory(tail):
    """Our 103-entry ZIP64 directory fits inside the capped suffix request."""
    index = tail.find(b"PK\x01\x02")
    entries = []
    while index >= 0 and tail[index : index + 4] == b"PK\x01\x02":
        header = struct.unpack_from("<4s6H3L5H2L", tail, index)
        length, extra, comment = header[10:13]
        start = index + 46
        item = {
            "name": tail[start : start + length].decode("utf-8"),
            "compressed_bytes": header[8],
            "bytes": header[9],
            "offset": header[-1],
            "compression": header[4],
            "crc32": header[7],
        }
        # Large offsets are represented in a ZIP64 extended-information field.
        extras = tail[start + length : start + length + extra]
        pos = 0
        while pos + 4 <= len(extras):
            tag, size = struct.unpack_from("<HH", extras, pos)
            values = extras[pos + 4 : pos + 4 + size]
            if tag == 1:
                at = 0
                for key in ["bytes", "compressed_bytes", "offset"]:
                    if item[key] == 0xFFFFFFFF:
                        item[key] = struct.unpack_from("<Q", values, at)[0]
                        at += 8
            pos += 4 + size
        entries.append(item)
        index = start + length + extra + comment
    if len(entries) != 103:
        raise ValueError("Archive directory changed or is incomplete")
    return entries


def selective(client, entry):
    if entry["bytes"] > 32768 or entry["compressed_bytes"] > 8192:
        raise ValueError("Only tiny allowlisted text files may be extracted")
    offset = entry["offset"]
    header = bounded(client, ZENODO, 30, f"bytes={offset}-{offset + 29}")
    if header[:4] != b"PK\x03\x04":
        raise ValueError("Invalid local ZIP header")
    name_length, extra_length = struct.unpack_from("<HH", header, 26)
    start = offset + 30 + name_length + extra_length
    data = bounded(
        client,
        ZENODO,
        entry["compressed_bytes"],
        f"bytes={start}-{start + entry['compressed_bytes'] - 1}",
    )
    if entry["compression"] == 8:
        decoder = zlib.decompressobj(-15)
        data = decoder.decompress(data, entry["bytes"] + 1)
        if not decoder.eof or decoder.unconsumed_tail:
            raise ValueError("Invalid or oversized compressed text")
    elif entry["compression"] != 0:
        raise ValueError("Unsupported compression")
    if len(data) != entry["bytes"] or zlib.crc32(data) != entry["crc32"]:
        raise ValueError("ZIP entry integrity failure")
    data.decode("utf-8")
    return data


def main():
    records = []
    with httpx.Client(timeout=30, follow_redirects=True, trust_env=False) as client:
        for owner in ["cuttalo", "churik5"]:
            inventory = json.loads((OUT / f"{owner}.json").read_text())
            paths = ["LICENSE", "README.md"]
            if owner == "cuttalo":
                paths.append("snapshots/2026-09-20.json")
            for path in paths:
                url = f"https://raw.githubusercontent.com/{inventory['repo']}/{inventory['revision']}/{path}"
                data = bounded(client, url, 200000)
                target = OUT / owner / path
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(data)
                records.append(
                    {
                        "path": str(target.relative_to(ROOT)),
                        "url": url,
                        "bytes": len(data),
                        "sha256": hashlib.sha256(data).hexdigest(),
                    }
                )
        tail = bounded(client, ZENODO, 65557, "bytes=-65557")
        entries = central_directory(tail)
        (OUT / "zenodo-zip-inventory.json").write_text(json.dumps(entries, indent=2))
        total = len(tail)
        for name in [
            "Artifacts_Submission/README.md",
            "Artifacts_Submission/Plots/Data/figure_2.csv",
        ]:
            entry = next(row for row in entries if row["name"] == name)
            data = selective(client, entry)
            target = OUT / "zenodo-selected" / Path(name).name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
            total += 30 + entry["compressed_bytes"]
            records.append(
                {
                    "path": str(target.relative_to(ROOT)),
                    "url": ZENODO,
                    "member": name,
                    "bytes": len(data),
                    "sha256": hashlib.sha256(data).hexdigest(),
                    "crc32_verified": True,
                    "license": "CC-BY-4.0; Zenodo record 14676377",
                }
            )
        inventory = json.loads((OUT / "hanan2001.json").read_text())
        for name in [
            "LICENSE",
            "README.md",
            "DATA/dataset_versions_point_in_time.csv",
            "DATA/partition_assignment.csv",
        ]:
            url = f"https://raw.githubusercontent.com/{inventory['repo']}/{inventory['revision']}/{name}"
            data = bounded(client, url, 8_000_000)
            target = (
                ROOT / "datasets/phase9" / name
                if name.startswith("DATA/")
                else OUT / "hanan2001" / name
            )
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
            records.append(
                {
                    "path": str(target.relative_to(ROOT)),
                    "url": url,
                    "bytes": len(data),
                    "sha256": hashlib.sha256(data).hexdigest(),
                    "license": "CC-BY-4.0 for derived data; MIT code",
                }
            )
        proof = {
            "sources": records,
            "zenodo_body_bytes_transferred": total,
            "archive_entries": len(entries),
            "full_archive_downloaded": False,
            "archive_labels": "Directory contains prompts, registry lists, aggregate plots and model weights, not an identified per-package hallucination cohort. No weights, packages or executable members acquired.",
        }
        (OUT / "acquisition.json").write_text(
            json.dumps(proof, indent=2), encoding="utf-8"
        )
        print(json.dumps({"text_sources": len(records), "zenodo_bytes": total}))


if __name__ == "__main__":
    main()
