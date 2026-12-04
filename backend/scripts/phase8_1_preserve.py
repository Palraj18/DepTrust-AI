"""Fingerprint non-fixture private data without exporting identities or reports."""

import argparse
import hashlib
import json

import httpx

from backend.app.config import ROOT, Settings


def main(action):
    settings = Settings()
    fixture_file = ROOT / "backend/.phase4-test-accounts.json"
    if fixture_file.exists():
        fixtures = json.loads(fixture_file.read_text())["accounts"]
        assert len(fixtures) == 2 and all(
            a["email"].startswith("phase4-") and a["email"].endswith("@example.test")
            for a in fixtures
        )
        ids = {a["id"] for a in fixtures}
    else:
        assert action == "after"
        cleanup = json.loads(
            (ROOT / "docs/test-results/phase8-1-cleanup.json").read_text()
        )
        assert (
            cleanup["project_ref"] == "kwkyzvpiuqieoyxiinxe"
            and cleanup["remote_account_404_verified"]
        )
        ids = set(cleanup["removed_fixture_ids"])
        assert len(ids) == 2
    result = {}
    with httpx.Client(
        base_url=settings.supabase_url,
        timeout=30,
        trust_env=False,
        headers={"apikey": settings.supabase_secret_key.get_secret_value()},
    ) as client:
        for table, select in [
            ("scan_reports", "id,user_id,report"),
            ("account_access", "user_id,role,disabled"),
        ]:
            digest = hashlib.sha256()
            count = 0
            for offset in range(0, 10000, 50):
                response = client.get(
                    "/rest/v1/" + table,
                    params={
                        "select": select,
                        "user_id": "not.in.(" + ",".join(sorted(ids)) + ")",
                        "order": "id" if table == "scan_reports" else "user_id",
                        "offset": offset,
                        "limit": 50,
                    },
                )
                response.raise_for_status()
                rows = response.json()
                for row in rows:
                    digest.update(
                        json.dumps(row, sort_keys=True, separators=(",", ":")).encode()
                    )
                    count += 1
                if len(rows) < 50:
                    break
            else:
                raise AssertionError(
                    "Unexpected data volume; no partial fingerprint accepted"
                )
            result[table] = {"non_fixture_rows": count, "sha256": digest.hexdigest()}
    folder = ROOT / "research/phase8_1"
    if action == "before" and (folder / "private-data-before.json").exists():
        assert (
            json.loads((folder / "private-data-before.json").read_text()) == result
        ), "Preserve the existing baseline; investigate changed data"
    if action == "after":
        baseline = json.loads((folder / "private-data-before.json").read_text())
        assert baseline == result, (
            "Non-fixture data changed; investigate without overwriting the baseline"
        )
    (folder / f"private-data-{action}.json").write_text(
        json.dumps(result, indent=2) + "\n", encoding="utf-8"
    )
    print(
        json.dumps(
            {
                "scope": "non-fixture reports and trusted access rows",
                "matched_baseline": action == "after",
                "data_exported": False,
            }
        )
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["before", "after"])
    main(parser.parse_args().action)
