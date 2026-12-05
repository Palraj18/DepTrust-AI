"""Archive a clean Phase 12/12.1 checkpoint and frozen files without credentials.

No deploy, push, database backup, dependency installation, or model execution.
The configured private environment and hosted database are preserved separately.
"""
import ast
import hashlib
import json
import subprocess
import zipfile
from datetime import UTC, datetime
from pathlib import Path

from dotenv import dotenv_values

from backend.app.config import ROOT, Settings


def main(phase="12"):
    assert phase in {"12", "12-1"}, "Choose an existing supported completion phase"
    checkpoint = f"phase{phase}-completed"
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=ROOT).decode().strip()

    assert not git("status", "--porcelain"), "Commit the reviewed source first"
    commit = git("rev-parse", "HEAD")
    assert git("rev-parse", checkpoint) == commit
    folder = ROOT / ".git/deptrust-checkpoints"
    target = folder / f"{checkpoint}.zip"
    assert not target.exists(), "Never overwrite an existing checkpoint"
    names = set(git("ls-files", "-z").split("\0")) - {""}
    frozen = []
    # Later UI checkpoints are source-only. Phase 9.1 is the complete frozen
    # artifact inventory, already verified during the live Phase 12 audit.
    with zipfile.ZipFile(folder / "phase9-1-completed.zip") as baseline:
        for name in baseline.namelist():
            if name.startswith(("models/", "datasets/")) and not name.endswith("/"):
                raw = (ROOT / name).read_bytes()
                assert hashlib.sha256(raw).digest() == hashlib.sha256(baseline.read(name)).digest(), name
                names.add(name)
                frozen.append(name)
    assert len([n for n in frozen if n.startswith("models/")]) == 36
    settings = Settings()
    secrets = [s.get_secret_value() for s in [settings.supabase_secret_key,
               settings.supabase_publishable_key, settings.metrics_token]]
    config = dotenv_values(ROOT / "infra/.env")
    secret_dir = Path(config["DEPTRUST_INFRA_SECRET_DIR"])
    secrets.extend(p.read_text().strip() for p in secret_dir.iterdir() if p.is_file())
    records = []
    for name in sorted(names):
        path = ROOT / name
        assert path.resolve().is_relative_to(ROOT.resolve())
        assert not set(path.relative_to(ROOT).parts) & {".git", ".runtime", ".venv", "node_modules", "local-secrets", "dist"}
        assert not (path.name.startswith(".env") and not path.name.endswith(".example"))
        assert path.name != ".phase4-test-accounts.json"
        raw = path.read_bytes()
        assert not any(s.encode() in raw for s in secrets if len(s) > 10), name
        records.append({"path": name, "bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest()})
    manifest = {"phase": phase.replace("-", "."), "created_at": datetime.now(UTC).isoformat(), "commit": commit,
                "tag": checkpoint, "files": records,
                "frozen_baseline": "phase9-1-completed.zip", "frozen_files": frozen,
                "private_environment_and_database_included": False}
    with zipfile.ZipFile(target, "x", zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
        for row in records:
            archive.write(ROOT / row["path"], row["path"])
        archive.writestr("CHECKPOINT-MANIFEST.json", json.dumps(manifest, indent=2))
    with zipfile.ZipFile(target) as archive:
        assert archive.testzip() is None
        for row in records:
            raw = archive.read(row["path"])
            assert hashlib.sha256(raw).hexdigest() == row["sha256"]
            if row["path"].endswith(".py"):
                ast.parse(raw, filename=row["path"])
        assert json.loads(archive.read("CHECKPOINT-MANIFEST.json"))["commit"] == commit
    proof = {"archive": str(target.relative_to(ROOT)), "commit": commit, "tag": checkpoint,
             "files_verified": len(records), "frozen_files_verified": len(frozen),
             "frozen_models_verified": 36, "sha256": hashlib.sha256(target.read_bytes()).hexdigest(),
             "bytes": target.stat().st_size, "CRC": "passed", "per_file_sha256": "passed",
             "python_source_parse": "passed", "known_credential_scan": "passed"}
    (folder / f"{checkpoint}.integrity.json").write_text(json.dumps(proof, indent=2), encoding="utf-8")
    print(json.dumps(proof, indent=2))


if __name__ == "__main__":
    main()
