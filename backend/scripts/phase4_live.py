"""Real Supabase Auth/RLS and scanner integration. Never prints credentials.

Creates two reserved-domain test accounts without sending email. Run cleanup
after browser testing; no real account or unrelated project is touched.
"""
import argparse
import asyncio
import json
import secrets
from uuid import uuid4

import httpx

from backend.app.config import ROOT, Settings
from backend.app.main import create_app
from backend.app.models import utcnow

PRIVATE_FILE = ROOT / "backend/.phase4-test-accounts.json"
PROJECT = "kwkyzvpiuqieoyxiinxe"


def checked(response, codes, operation):
    if response.status_code not in codes:
        raise AssertionError(f"{operation}: unexpected HTTP {response.status_code}")
    return response.json() if response.content else None


async def main(cleanup=False, report_path=None):
    settings = Settings()
    outcomes = []
    async with httpx.AsyncClient(base_url=settings.supabase_url, timeout=30, trust_env=False) as remote:
        admin = {"apikey": settings.supabase_secret_key.get_secret_value()}
        publishable = settings.supabase_publishable_key.get_secret_value()
        if cleanup:
            if not PRIVATE_FILE.exists():
                print("No Phase 4 test accounts to clean up.")
                return
            fixture = json.loads(PRIVATE_FILE.read_text(encoding="utf-8"))
            assert fixture["project_ref"] == PROJECT
            for account in fixture["accounts"]:
                assert account["email"].startswith("phase4-") and account["email"].endswith("@example.test")
                checked(await remote.delete("/auth/v1/admin/users/" + account["id"], headers=admin), {200, 204, 404}, "test account cleanup")
            PRIVATE_FILE.unlink()
            print("Removed only the two generated Phase 4 test accounts and their cascading test reports.")
            return
        if PRIVATE_FILE.exists():
            fixture = json.loads(PRIVATE_FILE.read_text(encoding="utf-8"))
            assert fixture["project_ref"] == PROJECT
        else:
            fixture = {"project_ref": PROJECT, "accounts": []}
            for name in ["a", "b"]:
                account = {"email": f"phase4-{name}-{uuid4().hex[:12]}@example.test",
                           "password": secrets.token_urlsafe(24) + "!Aa9"}
                result = checked(await remote.post("/auth/v1/admin/users", headers=admin,
                    json={**account, "email_confirm": name == "b"}), {200, 201}, "create isolated test account")
                account["id"] = result["id"]
                fixture["accounts"].append(account)
                PRIVATE_FILE.write_text(json.dumps(fixture), encoding="utf-8")
        a = fixture["accounts"][0]
        a_status = checked(await remote.get('/auth/v1/admin/users/' + a['id'], headers=admin), {200}, 'inspect test account verification')
        if not a_status.get('email_confirmed_at'):
            denied = await remote.post("/auth/v1/token?grant_type=password", headers={"apikey": publishable},
                                       json={"email": a["email"], "password": a["password"]})
            assert denied.status_code == 400 and denied.json().get("error_code") == "email_not_confirmed"
            outcomes.append({"check": "unverified_email_login_rejected", "passed": True})
            checked(await remote.put("/auth/v1/admin/users/" + a["id"], headers=admin,
                                     json={"email_confirm": True}), {200}, "confirm isolated fixture account")

        sessions = []
        for account in fixture["accounts"]:
            data = checked(await remote.post("/auth/v1/token?grant_type=password", headers={"apikey": publishable},
                json={"email": account["email"], "password": account["password"]}), {200}, "password login")
            sessions.append(data)
        user_headers = [{"Authorization": "Bearer " + session["access_token"]} for session in sessions]
        rest_headers = [{"apikey": publishable, **h} for h in user_headers]
        outcomes.append({"check": "two_confirmed_accounts_can_log_in", "passed": True})
        app = create_app(settings)
        async with app.router.lifespan_context(app):  # noqa: SIM117 - explicit application and HTTP fixture lifetimes
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app, client=("127.0.0.1", 50000)),
                                         base_url="http://127.0.0.1:8000", timeout=90) as client:
                assert (await client.get("/api/v1/scans")).status_code == 401
                assert (await client.get("/api/v1/scans", headers={"Authorization": "Bearer invalid"})).status_code == 401
                report_ids = []
                payloads = [
                    ("/api/v1/scans/packages", {"packages": [{"ecosystem": "PyPI", "name": "requests", "version": "2.19.1"}]}),
                    ("/api/v1/scans/manifests", {"manifest_type": "package.json", "content": '{"dependencies":{"lodash":"4.17.20"}}'}),
                    ("/api/v1/scans/manifests", {"manifest_type": "requirements.txt", "content": "requests==2.19.1\nrequests>=2.0"}),
                ]
                for endpoint, payload in payloads:
                    report = checked(await client.post(endpoint, headers=user_headers[0], json=payload), {200}, "authenticated scan")
                    assert report["persistence"]["status"] == "saved", "Scanner evidence was not saved"
                    report_ids.append(report["scan_id"])
                upload = checked(await client.post("/api/v1/scans/uploads", headers=user_headers[0],
                    data={"manifest_type": "package.json"}, files={"file": ("package.json", b'{"dependencies":{"@types/is-number":"3.0.0"}}', "application/json")}), {200}, "authenticated upload")
                assert upload["persistence"]["status"] == "saved"
                report_ids.append(upload["scan_id"])
                outcomes.append({"check": "all_four_scan_modes_persist_real_evidence", "passed": True, "scan_count": 4})
                b_report = checked(await client.post("/api/v1/scans/packages", headers=user_headers[1],
                    json={"packages": [{"ecosystem": "npm", "name": "@types/is-number", "version": "3.0.0"}]}), {200}, "second account scan")
                assert b_report["persistence"]["status"] == "saved"
                b_id = b_report["scan_id"]
                for headers, other_id in [(user_headers[0], b_id), (user_headers[1], report_ids[0])]:
                    for suffix in ["", "/report.json", "/report.csv"]:
                        assert (await client.get(f"/api/v1/scans/{other_id}{suffix}", headers=headers)).status_code == 404
                    assert (await client.delete(f"/api/v1/scans/{other_id}", headers=headers)).status_code == 404
                outcomes.append({"check": "bidirectional_cross_user_read_download_delete_denied", "passed": True})
                profile = checked(await client.patch("/api/v1/account/profile", headers=user_headers[0],
                    json={"display_name": "Phase 4 User A", "preferences": {"theme": "dark", "reduced_motion": "always"}}), {200}, "owned profile update")
                assert profile["display_name"] == "Phase 4 User A"
                other_profile = checked(await client.get("/api/v1/account/profile", headers=user_headers[1]), {200}, "second profile")
                assert other_profile["display_name"] != "Phase 4 User A"
                a_stats = checked(await client.get("/api/v1/dashboard", headers=user_headers[0]), {200}, "owned statistics")
                b_stats = checked(await client.get("/api/v1/dashboard", headers=user_headers[1]), {200}, "second statistics")
                assert a_stats["metrics"]["totalScans"] >= 4 and b_stats["metrics"]["totalScans"] >= 1
                own_ids = {s["scan_id"] for s in checked(await client.get("/api/v1/scans", headers=user_headers[0]), {200}, "history")["items"]}
                assert set(report_ids) <= own_ids and b_id not in own_ids
                search = checked(await client.get("/api/v1/scans?q=lodash&category=vulnerable", headers=user_headers[0]), {200}, "history search/filter")
                assert search["items"]
                outcomes.append({"check": "profile_history_search_filters_and_owned_statistics", "passed": True})
                historical = checked(await client.get("/api/v1/scans/" + report_ids[0], headers=user_headers[0]), {200}, "history report")
                before_retry = checked(await client.get('/api/v1/scans', headers=user_headers[0]), {200}, 'history before idempotent retry')['total']
                retried = checked(await client.post('/api/v1/scans/' + report_ids[0] + '/save', headers=user_headers[0]), {200}, 'idempotent trusted save retry')
                assert retried['persistence']['status'] == 'saved'
                assert checked(await client.get('/api/v1/scans', headers=user_headers[0]), {200}, 'history after idempotent retry')['total'] == before_retry
                outcomes.append({'check': 'trusted_save_retry_does_not_duplicate_or_rewrite_evidence', 'passed': True})
                for extension in ["json", "csv"]:
                    assert (await client.get(f"/api/v1/scans/{report_ids[0]}/report.{extension}", headers=user_headers[0])).status_code == 200
                assert historical["retrieved_from_history"] and historical["report_expires_at"] is None

                # Direct Data API attempts bypass the backend, exercising actual grants/RLS.
                for table in ["scan_reports", "scan_dependencies", "dependency_findings", "vulnerability_findings"]:
                    rows = checked(await remote.get("/rest/v1/" + table, headers=rest_headers[0],
                        params={"user_id": "eq." + fixture["accounts"][1]["id"], "select": "user_id"}), {200}, "direct cross-user RLS")
                    assert rows == []
                forbidden_insert = await remote.post("/rest/v1/scan_reports", headers=rest_headers[0],
                    json={"id": str(uuid4()), "user_id": fixture["accounts"][0]["id"], "scanned_at": historical["scanned_at"], "report": historical})
                assert forbidden_insert.status_code in {401, 403}
                forbidden_update = await remote.patch("/rest/v1/scan_reports", headers=rest_headers[0],
                    params={"id": "eq." + report_ids[0]}, json={"report": historical})
                assert forbidden_update.status_code in {401, 403}
                forged_rpc = await remote.post("/rest/v1/rpc/store_verified_scan", headers=rest_headers[0],
                    json={"p_user_id": fixture["accounts"][0]["id"], "p_report": historical})
                assert forged_rpc.status_code in {401, 403, 404}
                anonymous = await remote.get("/rest/v1/scan_reports", headers={"apikey": publishable})
                assert anonymous.status_code in {401, 403}
                b_owner = fixture['accounts'][1]['id']
                assert checked(await remote.get('/rest/v1/profiles', headers=rest_headers[0],
                    params={'user_id': 'eq.' + b_owner, 'select': 'user_id'}), {200}, 'cross-owner profile RLS') == []
                foreign_profile = checked(await remote.patch('/rest/v1/profiles', headers={**rest_headers[0], 'Prefer': 'return=representation'},
                    params={'user_id': 'eq.' + b_owner}, json={'display_name': 'forged'}), {200}, 'cross-owner profile update RLS')
                assert foreign_profile == []
                cross_insert = await remote.post('/rest/v1/profiles', headers=rest_headers[0],
                    json={'user_id': b_owner, 'display_name': 'forged'})
                assert cross_insert.status_code in {401, 403, 409}
                outcomes.append({"check": "real_rls_views_no_anonymous_access_no_fabricated_evidence", "passed": True})
                checked(await client.delete("/api/v1/scans/" + report_ids[-1], headers=user_headers[0]), {200}, "owned deletion")
                assert (await client.get("/api/v1/scans/" + report_ids[-1], headers=user_headers[0])).status_code == 404
                outcomes.append({"check": "owned_deletion_and_exports", "passed": True})

        # A new application process/session has no local report cache to fall back to.
        fresh = create_app(settings)
        async with fresh.router.lifespan_context(fresh):  # noqa: SIM117 - a distinct restart is part of the assertion
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=fresh, client=("127.0.0.1", 50001)), base_url="http://127.0.0.1:8000") as restored:
                restored_report = checked(await restored.get("/api/v1/scans/" + report_ids[0], headers=user_headers[0]), {200}, "persistent report after app restart")
                assert restored_report["scanned_at"] == historical["scanned_at"]
        outcomes.append({"check": "persistence_across_backend_restart_preserves_evidence_time", "passed": True})
        for headers in user_headers:
            checked(await remote.post("/auth/v1/logout?scope=local", headers={"apikey": publishable, **headers}), {200, 204}, "sign out")
        outcomes.append({"check": "real_auth_logout", "passed": True,
                         "limitation": "Already issued access tokens can remain valid until expiry; refresh-token sessions were signed out."})
        summary = {"verified_at": utcnow().isoformat(), "project_ref": PROJECT, "all_passed": True,
                   "outcomes": outcomes, "email_delivery_tested": False,
                   "note": "Reserved-domain fixtures were administratively confirmed; no confirmation/reset email was sent. Test accounts are temporary and cleaned up after browser verification."}
        out = ROOT / (report_path or "docs/test-results/phase4-live.json")
        if not out.resolve().is_relative_to(ROOT.resolve()):
            raise ValueError('Test report must stay inside this project')
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(json.dumps(summary, indent=2), encoding="utf-8")
        print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--cleanup", action="store_true")
    parser.add_argument('--output', default=None)
    args = parser.parse_args()
    asyncio.run(main(args.cleanup, args.output))
