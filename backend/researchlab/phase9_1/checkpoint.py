"""New-only Phase 9.1 recovery archive; existing Phase 9 artifacts must match."""

import hashlib
import json
import subprocess
import zipfile
from datetime import UTC, datetime

from backend.app.config import ROOT, Settings


def preservation():
    baseline = ROOT / ".git/deptrust-checkpoints/phase9-completed.zip"
    assert (
        hashlib.sha256(baseline.read_bytes()).hexdigest()
        == "59ef8092ac3d84974dda4efc2697057a830c082a2c346ad5f2be78b34fb51eed"
    )
    names = []
    with zipfile.ZipFile(baseline) as archive:
        manifest = json.loads(archive.read("CHECKPOINT-MANIFEST.json"))
        for row in manifest["files"]:
            archived = archive.read(row["path"])
            assert hashlib.sha256(archived).hexdigest() == row["sha256"], row["path"]
            path = row["path"].replace("\\", "/")
            if path.startswith(
                (
                    "research/phase9/",
                    "backend/researchlab/phase9/",
                    "backend/tests/test_phase9.py",
                    "models/phase9-",
                    "datasets/phase9/",
                )
            ):
                current = ROOT / path
                assert (
                    hashlib.sha256(current.read_bytes()).hexdigest()
                    == row["sha256"]
                ), path
            if path.startswith(("models/", "datasets/")):
                names.append(row["path"])
    return names


def main():
    if subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT).strip():
        raise RuntimeError("A clean reviewed local checkpoint is required")
    names = set(preservation())
    names.update(
        filter(
            None,
            subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT)
            .decode()
            .split("\0"),
        )
    )
    for folder in ["models/phase9_1-preview", "datasets/phase9_1"]:
        names.update(
            path.relative_to(ROOT).as_posix()
            for path in (ROOT / folder).rglob("*")
            if path.is_file()
        )
    settings = Settings()
    secrets = [
        settings.supabase_secret_key.get_secret_value(),
        settings.supabase_publishable_key.get_secret_value(),
        settings.metrics_token.get_secret_value(),
    ]
    folder = settings.job_input_dir.parent / "infra-secrets"
    if folder.exists():
        secrets.extend(
            path.read_text().strip() for path in folder.iterdir() if path.is_file()
        )
    records = []
    for name in sorted(names):
        path = ROOT / name
        assert path.resolve().is_relative_to(ROOT.resolve()) and not path.is_symlink()
        assert not any(
            part
            in {".git", ".runtime", ".venv", "node_modules", "dist", "local-secrets"}
            for part in path.relative_to(ROOT).parts
        )
        assert not (path.name.startswith(".env") and not path.name.endswith(".example"))
        assert path.name != ".phase4-test-accounts.json"
        raw = path.read_bytes()
        assert not any(
            secret.encode() in raw for secret in secrets if len(secret) > 10
        ), name
        records.append(
            {"path": name, "bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
        )
    commit = (
        subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT).decode().strip()
    )
    manifest = {
        "commit": commit,
        "created_at": datetime.now(UTC).isoformat(),
        "files": records,
        "phase9_checkpoint_unchanged": True,
        "known_credential_scan": "passed",
    }
    target = ROOT / ".git/deptrust-checkpoints/phase9-1-completed.zip"
    with zipfile.ZipFile(target, "x", zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for row in records:
            archive.write(ROOT / row["path"], row["path"])
        archive.writestr("CHECKPOINT-MANIFEST.json", json.dumps(manifest, indent=2))
    with zipfile.ZipFile(target) as archive:
        assert archive.testzip() is None
        for row in records:
            assert (
                hashlib.sha256(archive.read(row["path"])).hexdigest() == row["sha256"]
            )
    result = {
        "archive": str(target.relative_to(ROOT)),
        "commit": commit,
        "files_verified": len(records),
        "bytes": target.stat().st_size,
        "sha256": hashlib.sha256(target.read_bytes()).hexdigest(),
        "CRC": "passed",
        "per_file_sha256": "passed",
        "known_credential_scan": "passed",
        "phase9_unchanged": True,
    }
    target.with_suffix(".integrity.json").write_text(
        json.dumps(result, indent=2), encoding="utf-8"
    )
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
