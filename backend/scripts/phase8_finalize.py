"""Verify credentials/artifacts and remove only the confirmed reserved test fixtures."""

import hashlib
import json
import subprocess
from datetime import UTC, datetime
from uuid import UUID

import httpx

from backend.app.config import ROOT, Settings
from backend.app.jobs.storage import InputStore, is_link


def main(phase="8"):
    if phase not in {"8", "8-1", "8-1-job-ux", "9"}:
        raise ValueError("Unknown cleanup phase")
    settings = Settings()
    fixture_path = ROOT / "backend/.phase4-test-accounts.json"
    if not fixture_path.exists():
        raise RuntimeError(
            "Fixture credentials are absent; inspect the existing cleanup report instead of guessing accounts."
        )
    fixture = json.loads(fixture_path.read_text(encoding="utf-8"))
    assert fixture["project_ref"] == "kwkyzvpiuqieoyxiinxe"
    accounts = fixture["accounts"]
    assert len(accounts) == 2
    for account in accounts:
        UUID(account["id"])
        assert account["email"].startswith("phase4-") and account["email"].endswith(
            "@example.test"
        )

    private_values = [
        settings.supabase_secret_key.get_secret_value(),
        settings.metrics_token.get_secret_value(),
    ]
    secret_folder = settings.job_input_dir.parent / "infra-secrets"
    if secret_folder.exists():
        private_values.extend(
            p.read_text(encoding="utf-8").strip()
            for p in secret_folder.iterdir()
            if p.is_file() and p.name != "supabase_publishable_key"
        )
    private_values.extend(a["password"] for a in accounts)
    source_values = [
        *private_values,
        settings.supabase_publishable_key.get_secret_value(),
    ]
    names = (
        subprocess.check_output(
            ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"],
            cwd=ROOT,
        )
        .decode()
        .split("\0")
    )
    checked = 0
    for name in filter(None, names):
        path = ROOT / name
        if path.is_file():
            raw = path.read_bytes()
            assert not any(
                value.encode() in raw for value in source_values if len(value) > 10
            ), f"Credential found in {name}"
            checked += 1
    build_files = list((ROOT / "frontend/dist").rglob("*"))
    for path in build_files:
        if path.is_file():
            assert not any(
                value.encode() in path.read_bytes()
                for value in private_values
                if len(value) > 10
            ), "Private credential found in build output"

    headers = {"apikey": settings.supabase_secret_key.get_secret_value()}
    ids = {a["id"] for a in accounts}
    store = InputStore(settings.job_input_dir)
    removed_inputs = 0
    removed_fixture_audits = 0
    non_fixture_audits_preserved = None
    with httpx.Client(
        base_url=settings.supabase_url, timeout=30, trust_env=False
    ) as remote:

        def user_ids():
            found = set()
            for page in range(1, 101):
                response = remote.get(
                    "/auth/v1/admin/users",
                    headers=headers,
                    params={"page": page, "per_page": 100},
                )
                response.raise_for_status()
                users = response.json()["users"]
                found.update(user["id"] for user in users)
                if len(users) < 100:
                    return found
            raise RuntimeError(
                "Unexpected account volume; refuse incomplete preservation verification"
            )

        before_other = user_ids() - ids
        # Verify actual remote identity before deleting anything, not just local labels.
        remaining = set()
        for account in accounts:
            response = remote.get(
                "/auth/v1/admin/users/" + account["id"], headers=headers
            )
            if response.status_code == 404:
                continue  # Resume safely after a previous successful deletion.
            response.raise_for_status()
            assert response.json()["email"] == account["email"]
            remaining.add(account["id"])
        response = remote.get(
            "/rest/v1/scan_jobs",
            headers=headers,
            params={
                "select": "id,state",
                "user_id": "in.(" + ",".join(sorted(ids)) + ")",
                "state": "in.(queued,running,retrying,cancellation_requested)",
            },
        )
        response.raise_for_status()
        assert response.json() == [], (
            "Fixture work is still active; finish or cancel it before cleanup"
        )

        if phase in {"8-1", "8-1-job-ux", "9"}:
            # Cleanup authorization covers only the positively identified fixtures.
            # Preserve every audit record whose actor is not one of those accounts.
            before_audit = remote.get(
                "/rest/v1/operational_audit",
                headers=headers,
                params={"select": "id,actor", "order": "id", "limit": 10000},
            )
            before_audit.raise_for_status()
            assert len(before_audit.json()) < 10000, (
                "Refuse an incomplete audit preservation check"
            )
            other_audits = {
                row["id"] for row in before_audit.json() if row["actor"] not in ids
            }
            deleted_audit = remote.delete(
                "/rest/v1/operational_audit",
                headers={**headers, "Prefer": "return=representation"},
                params={"actor": "in.(" + ",".join(sorted(ids)) + ")", "select": "id"},
            )
            deleted_audit.raise_for_status()
            removed_fixture_audits = len(deleted_audit.json())
            after_audit = remote.get(
                "/rest/v1/operational_audit",
                headers=headers,
                params={"select": "id,actor", "order": "id", "limit": 10000},
            )
            after_audit.raise_for_status()
            assert all(row["actor"] not in ids for row in after_audit.json())
            assert {row["id"] for row in after_audit.json()} == other_audits
            non_fixture_audits_preserved = True

        for account in accounts:
            if account["id"] not in remaining:
                assert (
                    remote.get(
                        "/auth/v1/admin/users/" + account["id"], headers=headers
                    ).status_code
                    == 404
                )
            else:
                login = remote.post(
                    "/auth/v1/token?grant_type=password",
                    headers={
                        "apikey": settings.supabase_publishable_key.get_secret_value()
                    },
                    json={"email": account["email"], "password": account["password"]},
                )
                login.raise_for_status()
                token = login.json()["access_token"]
                logout = remote.post(
                    "/auth/v1/logout?scope=global",
                    headers={
                        "apikey": settings.supabase_publishable_key.get_secret_value(),
                        "Authorization": "Bearer " + token,
                    },
                )
                assert logout.status_code in {200, 204}
                deleted = remote.delete(
                    "/auth/v1/admin/users/" + account["id"], headers=headers
                )
                assert deleted.status_code in {200, 204}
                assert (
                    remote.get(
                        "/auth/v1/admin/users/" + account["id"], headers=headers
                    ).status_code
                    == 404
                )
            folder = store.root / account["id"]
            if folder.exists():
                assert (
                    not is_link(folder)
                    and folder.resolve().parent == store.root.resolve()
                )
                for path in folder.glob("*.json"):
                    UUID(path.stem)
                    store.delete(account["id"], path.stem)
                    removed_inputs += 1
                if not any(folder.iterdir()):
                    folder.rmdir()
        for table in ("scan_jobs", "scan_reports", "account_access"):
            response = remote.get(
                "/rest/v1/" + table,
                headers=headers,
                params={
                    "select": "user_id",
                    "user_id": "in.(" + ",".join(sorted(ids)) + ")",
                },
            )
            response.raise_for_status()
            assert response.json() == [], "Fixture records remain in " + table
        assert user_ids() == before_other, (
            "Non-fixture account set changed during cleanup"
        )
    fixture_path.unlink()
    result = {
        "verified_on_local_date": "2026-12-05",
        "verified_at_utc": datetime.now(UTC).isoformat(),
        "project_ref": "kwkyzvpiuqieoyxiinxe",
        "removed_fixture_accounts": 2,
        "removed_fixture_ids": sorted(ids),
        "global_sessions_signed_out": True,
        "remote_account_404_verified": True,
        "fixture_jobs_reports_access_rows_remaining": 0,
        "fixture_profile_rows_remaining": None,
        "profiles_verification": "requires separate read-only SQL because Data API access is intentionally revoked",
        "fixture_input_files_remaining": 0,
        "fixture_input_files_removed": removed_inputs,
        "fixture_audit_rows_removed": removed_fixture_audits,
        "non_fixture_audits_preserved": non_fixture_audits_preserved,
        "private_fixture_credentials_file_removed": True,
        "non_fixture_account_set_unchanged": True,
        "non_fixture_accounts_preserved": len(before_other),
        "non_fixture_id_set_sha256": hashlib.sha256(
            "\n".join(sorted(before_other)).encode()
        ).hexdigest(),
        "known_credential_scan_source_files": checked,
        "known_credential_scan_build_files": sum(p.is_file() for p in build_files),
        "credential_scan": "passed; intentionally public build publishable key permitted",
    }
    (ROOT / f"docs/test-results/phase{phase}-cleanup.json").write_text(
        json.dumps(result, indent=2), encoding="utf-8"
    )
    print(
        json.dumps(
            {
                "removed_fixture_accounts": 2,
                "non_fixture_accounts_preserved": len(before_other),
                "credential_scan": "passed",
                "fixture_records_remaining": 0,
            }
        )
    )


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser()
    parser.add_argument("--phase", choices=["8", "8-1", "8-1-job-ux", "9"], default="8")
    main(parser.parse_args().phase)
