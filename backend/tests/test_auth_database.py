"""Cryptographic auth tests and mocked persistence/authorization regressions.

Actual Postgres/RLS checks are separately recorded by phase4_live.py.
"""
import json
from contextlib import ExitStack
from datetime import UTC, datetime
from uuid import UUID

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec

from backend.app.auth import Identity
from backend.app.config import Settings
from backend.app.database import SupabaseHistory
from backend.app.main import create_app
from backend.tests.conftest import ASGIClient, default_handler
from backend.tests.fakes import FakeHistory

A = '11111111-1111-4111-8111-111111111111'
B = '22222222-2222-4222-8222-222222222222'
URL = 'https://kwkyzvpiuqieoyxiinxe.supabase.co'


class SignedFixture:
    def __init__(self):
        self.key = ec.generate_private_key(ec.SECP256R1())
        self.jwk = {**json.loads(jwt.algorithms.ECAlgorithm.to_jwk(self.key.public_key())), 'kid': 'fixture-key', 'alg': 'ES256'}
        self.confirmed = True
        self.auth_calls = 0

    def token(self, user=A, **overrides):
        now = int(datetime.now(UTC).timestamp())
        claims = {'sub': user, 'iss': URL + '/auth/v1', 'aud': 'authenticated', 'role': 'authenticated',
                  'iat': now - 1, 'exp': now + 3600, **overrides}
        return jwt.encode(claims, self.key, algorithm='ES256', headers={'kid': 'fixture-key'})

    def identity_response(self, request):
        if request.url.path.endswith('/.well-known/jwks.json'):
            return httpx.Response(200, json={'keys': [self.jwk]})
        if request.url.path.endswith('/user'):
            self.auth_calls += 1
            try:
                claims = jwt.decode(request.headers['authorization'][7:], self.key.public_key(), algorithms=['ES256'],
                                    audience='authenticated', issuer=URL + '/auth/v1')
                return httpx.Response(200, json={'id': claims['sub'], 'email': 'fixture@example.test',
                    'email_confirmed_at': '2026-01-01T00:00:00Z' if self.confirmed else None, 'is_anonymous': False})
            except jwt.PyJWTError:
                return httpx.Response(401, json={'error': 'invalid fixture token'})
        raise AssertionError('Unexpected identity endpoint')


@pytest.fixture
def authenticated_clients():
    fixture = SignedFixture()
    history = FakeHistory()
    settings = Settings(_env_file=None, supabase_publishable_key='sb_publishable_fixture', supabase_secret_key='sb_secret_fixture', max_retries=0)
    with ExitStack() as stack:
        def make():
            app = create_app(settings, transport=httpx.MockTransport(default_handler),
                             identity_transport=httpx.MockTransport(fixture.identity_response), history_repository=history)
            return stack.enter_context(ASGIClient(app))
        yield fixture, history, make


@pytest.mark.parametrize('path', ['/api/v1/scans', '/api/v1/dashboard', '/api/v1/account/profile', f'/api/v1/scans/{A}', f'/api/v1/scans/{A}/report.json', f'/api/v1/scans/{A}/report.csv'])
def test_private_endpoints_reject_missing_tokens(authenticated_clients, path):
    _, _, make = authenticated_clients
    response = make().get(path)
    assert response.status_code == 401 and response.headers['www-authenticate'] == 'Bearer'


@pytest.mark.parametrize('claims', [{'exp': 1}, {'aud': 'other'}, {'iss': 'https://evil.example/auth/v1'},
                                  {'role': 'service_role'}, {'is_anonymous': True}, {'sub': 'not-a-uuid'}])
def test_invalid_expired_wrong_project_and_anonymous_tokens(authenticated_clients, claims):
    fixture, _, make = authenticated_clients
    response = make().get('/api/v1/scans', headers={'Authorization': 'Bearer ' + fixture.token(**claims)})
    assert response.status_code == 401
    assert response.json()['error']['code'] == 'invalid_token'


def test_unverified_account_rejected_even_with_valid_signature(authenticated_clients):
    fixture, _, make = authenticated_clients
    fixture.confirmed = False
    response = make().get('/api/v1/scans', headers={'Authorization': 'Bearer ' + fixture.token()})
    assert response.status_code == 403 and response.json()['error']['code'] == 'email_verification_required'


def test_no_unsigned_or_hs256_algorithm_confusion(authenticated_clients):
    _, _, make = authenticated_clients
    client = make()
    tokens = [jwt.encode({'sub': A}, key='', algorithm='none'), jwt.encode({'sub': A}, key='x' * 64, algorithm='HS256'), 'malformed']
    for token in tokens:
        response = client.get('/api/v1/scans', headers={'Authorization': 'Bearer ' + token})
        assert response.status_code == 401


def test_real_crypto_subject_owns_reports_across_app_restarts(authenticated_clients):
    fixture, history, make = authenticated_clients
    client = make()
    a = {'Authorization': 'Bearer ' + fixture.token(A)}
    b = {'Authorization': 'Bearer ' + fixture.token(B, user_metadata={'role': 'admin'})}
    response = client.post('/api/v1/scans/packages', headers=a, json={'packages': [{'ecosystem': 'npm', 'name': 'react', 'version': '18.2.0'}]})
    assert response.status_code == 200
    report = response.json(); scan_id = report['scan_id']
    assert report['persistence']['status'] == 'saved'
    assert history.rows[scan_id]['owner'] == A
    for suffix in ['', '/report.json', '/report.csv']:
        assert client.get(f'/api/v1/scans/{scan_id}{suffix}', headers=b).status_code == 404
        assert client.get(f'/api/v1/scans/{scan_id}{suffix}', headers=a).status_code == 200
    assert client.request('DELETE', '/api/v1/scans/' + scan_id, headers=b).status_code == 404
    assert client.get('/api/v1/scans', headers=b).json()['total'] == 0
    restored = make().get('/api/v1/scans/' + scan_id, headers=a).json()
    assert restored['scanned_at'] == report['scanned_at'] and restored['retrieved_from_history']
    assert client.request('DELETE', '/api/v1/scans/' + scan_id, headers=a).status_code == 200
    assert client.get('/api/v1/scans/' + scan_id, headers=a).status_code == 404


def test_database_failure_is_explicit_and_unsaved_fallback_is_owner_scoped(authenticated_clients):
    fixture, history, make = authenticated_clients
    client = make(); history.fail_writes = True
    a = {'Authorization': 'Bearer ' + fixture.token(A)}
    b = {'Authorization': 'Bearer ' + fixture.token(B)}
    body = {'packages': [{'ecosystem': 'npm', 'name': 'react', 'version': '18.2.0'}]}
    report = client.post('/api/v1/scans/packages', headers=a, json=body).json()
    assert report['persistence']['status'] == 'failed' and not history.rows
    scan_id = report['scan_id']
    assert client.get('/api/v1/scans/' + scan_id, headers=a).status_code == 200
    assert client.get('/api/v1/scans/' + scan_id, headers=b).status_code == 404
    history.fail_writes = False
    saved = client.post(f'/api/v1/scans/{scan_id}/save', headers=a).json()
    assert saved['persistence']['status'] == 'saved'
    assert not any(w.startswith('Scan completed, but saving') for w in saved['warnings'])
    assert len(history.rows) == 1


def test_client_cannot_submit_fabricated_reports_or_privileged_profile_fields(authenticated_clients):
    fixture, _, make = authenticated_clients
    client = make(); headers = {'Authorization': 'Bearer ' + fixture.token()}
    assert client.post('/api/v1/scans/packages', headers=headers, json={'report': {'trusted': True}}).status_code == 422
    assert client.request('PATCH', '/api/v1/account/profile', headers=headers, json={'user_id': B, 'display_name': 'forged'}).status_code == 422
    assert client.request('PATCH', '/api/v1/account/profile', headers=headers, json={'preferences': {'admin': 'true'}}).status_code == 422


def test_data_api_reads_never_use_backend_secret(authenticated_clients):
    import asyncio
    fixture, history, make = authenticated_clients
    client = make(); headers = {'Authorization': 'Bearer ' + fixture.token()}
    report = client.post('/api/v1/scans/packages', headers=headers, json={'packages': [{'ecosystem': 'npm', 'name': 'react', 'version': '18.2.0'}]}).json()
    stored = history.rows[report['scan_id']]['report']
    requests = []
    def handler(request):
        requests.append(request)
        if request.url.path.endswith('/rpc/store_verified_scan'):
            return httpx.Response(200, json={'saved_at': stored.scanned_at.isoformat()})
        return httpx.Response(200, json=[{'report': stored.model_dump(mode='json'), 'saved_at': stored.scanned_at.isoformat()}])
    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as transport:
            settings = Settings(_env_file=None, supabase_publishable_key='sb_publishable_fixture', supabase_secret_key='sb_secret_fixture')
            repository = SupabaseHistory(transport, settings)
            user = Identity(A, 'fixture@example.test', 'synthetic-access-token')
            await repository.save_verified(user, stored)
            await repository.get(user, report['scan_id'])
    asyncio.run(run())
    assert requests[0].headers['apikey'] == 'sb_secret_fixture' and 'authorization' not in requests[0].headers
    assert requests[1].headers['apikey'] == 'sb_publishable_fixture'
    assert requests[1].headers['authorization'] == 'Bearer synthetic-access-token'
    assert requests[1].url.params['user_id'] == 'eq.' + str(UUID(A))
