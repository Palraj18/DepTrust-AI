"""Create and verify a credential-free source + frozen-model recovery ZIP.

Run after a clean local commit. Does not push or restore/delete any files.
"""

import hashlib
import json
import subprocess
import zipfile
from datetime import UTC, datetime

from backend.app import __version__
from backend.app.config import ROOT, Settings


def main(checkpoint_name="integration", phase="8"):
    if phase not in {"8", "8-1", "8-1-job-ux", "9"}:
        raise ValueError("Unknown recovery checkpoint phase")
    if checkpoint_name not in {"integration", "recovery-tested", "completed"}:
        raise ValueError("Choose a known Phase 8 checkpoint name")
    if checkpoint_name == "completed" and subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT).strip():
        raise RuntimeError(
            "Commit the reviewed source changes before making the final archive."
        )
    folder = ROOT / ".git/deptrust-checkpoints"
    target = folder / f"phase{phase}-{checkpoint_name}.zip"
    if target.exists():
        raise FileExistsError(
            "Preserve the existing Phase 8 archive; checkpoints are never overwritten."
        )
    settings = Settings()
    secrets = [
        settings.supabase_secret_key.get_secret_value(),
        settings.supabase_publishable_key.get_secret_value(),
        settings.metrics_token.get_secret_value(),
    ]
    secret_folder = settings.job_input_dir.parent / "infra-secrets"
    if secret_folder.exists():
        secrets.extend(
            p.read_text(encoding="utf-8").strip()
            for p in secret_folder.iterdir()
            if p.is_file()
        )
    fixture = ROOT / "backend/.phase4-test-accounts.json"
    if fixture.exists():
        secrets.extend(
            a["password"] for a in json.loads(fixture.read_text())["accounts"]
        )
    names = set(
        filter(
            None,
            subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT)
            .decode()
            .split("\0"),
        )
    )
    with zipfile.ZipFile(folder / "before-phase8.zip") as baseline:
        assert baseline.testzip() is None
        for name in baseline.namelist():
            if name.startswith(("datasets/", "models/")):
                assert (ROOT / name).is_file(), name
                assert (
                    hashlib.sha256(baseline.read(name)).digest()
                    == hashlib.sha256((ROOT / name).read_bytes()).digest()
                ), name
                names.add(name)
    browser_zip = ROOT / "research/phase7/browser-project.zip"
    if phase == "9":
        # Only the explicitly inventoried new research data/models are added.
        inventory = json.loads((ROOT / "research/phase9/artifact_manifest.json").read_text())
        for item in inventory["files"]:
            path = ROOT / item["path"]
            assert path.resolve().is_relative_to((ROOT / "models/phase9-reported-v1").resolve()) or path.resolve().is_relative_to((ROOT / "datasets/phase9").resolve())
            assert hashlib.sha256(path.read_bytes()).hexdigest() == item["sha256"]
            names.add(path.relative_to(ROOT).as_posix())
    if browser_zip.is_file():
        assert browser_zip.stat().st_size < 100000
        names.add("research/phase7/browser-project.zip")
    records = []
    for name in sorted(names):
        p = ROOT / name
        assert p.resolve().is_relative_to(ROOT.resolve())
        assert not set(p.relative_to(ROOT).parts) & {
            ".git",
            "node_modules",
            ".venv",
            "dist",
            ".runtime",
            ".load-venv",
            "local-secrets",
        }
        assert not (p.name.startswith(".env") and not p.name.endswith(".example"))
        raw = p.read_bytes()
        assert not any(s.encode() in raw for s in secrets if len(s) > 10), (
            f"Credential-bearing file excluded: {name}"
        )
        records.append(
            {"path": name, "bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
        )
    manifest = {
        "created_at": datetime.now(UTC).isoformat(),
        "commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT)
        .decode()
        .strip(),
        "version": __version__,
        "files": records,
        "credential_check": "passed; env files and temporary accounts excluded",
        "frozen_models_and_data": "unchanged from before-phase8.zip",
    }
    with zipfile.ZipFile(target, "x", zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for row in records:
            archive.write(ROOT / row["path"], row["path"])
        archive.writestr("CHECKPOINT-MANIFEST.json", json.dumps(manifest, indent=2))
    with zipfile.ZipFile(target) as archive:
        assert archive.testzip() is None
        for row in records:
            assert (
                hashlib.sha256(archive.read(row["path"])).hexdigest() == row["sha256"]
            ), row["path"]
    result = {
        "archive": str(target.relative_to(ROOT)),
        "commit": manifest["commit"],
        "files_verified": len(records),
        "bytes": target.stat().st_size,
        "sha256": hashlib.sha256(target.read_bytes()).hexdigest(),
        "crc": "passed",
        "per_file_sha256": "passed",
        "credential_scan": "passed",
    }
    (folder / f"phase{phase}-{checkpoint_name}.integrity.json").write_text(
        json.dumps(result, indent=2), encoding="utf-8"
    )
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--name", choices=["integration", "recovery-tested", "completed"], default="integration"
    )
    parser.add_argument("--phase", choices=["8", "8-1", "8-1-job-ux", "9"], default="8")
    args = parser.parse_args()
    main(args.name, args.phase)
