"""Fixed-project Supabase JWT validation. No custom passwords or token signing."""

import asyncio
from dataclasses import dataclass, field
from time import monotonic
from typing import Annotated
from uuid import UUID

import httpx
import jwt
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import Settings
from .errors import InputError


@dataclass(frozen=True)
class Identity:
    user_id: str
    email: str
    access_token: str = field(repr=False)


class TokenVerifier:
    def __init__(self, client: httpx.AsyncClient, settings: Settings):
        self.client = client
        self.settings = settings
        self.keys: dict[str, dict] = {}
        self.expires_at = 0.0
        self.last_refresh = 0.0
        self.lock = asyncio.Lock()

    async def _keys(self, kid: str) -> dict | None:
        now = monotonic()
        if now < self.expires_at and kid in self.keys:
            return self.keys[kid]
        async with self.lock:
            now = monotonic()
            if now < self.expires_at and kid in self.keys:
                return self.keys[kid]
            # Unknown-kid attacks cannot cause an unbounded JWKS refresh storm.
            if self.keys and now - self.last_refresh < 10:
                return None
            self.last_refresh = now
            try:
                response = await self.client.get(
                    self.settings.supabase_url + "/auth/v1/.well-known/jwks.json"
                )
                if response.status_code != 200 or len(response.content) > 65536:
                    raise InputError(
                        "Account verification is temporarily unavailable.",
                        code="auth_unavailable",
                        status=503,
                    )
                doc = response.json()
                keys = doc.get("keys", [])
                self.keys = {
                    k["kid"]: k
                    for k in keys
                    if isinstance(k, dict) and isinstance(k.get("kid"), str)
                }
                self.expires_at = now + self.settings.jwks_cache_seconds
            except (httpx.HTTPError, ValueError, TypeError):
                raise InputError(
                    "Account verification is temporarily unavailable.",
                    code="auth_unavailable",
                    status=503,
                ) from None
        return self.keys.get(kid)

    async def verify(self, token: str) -> Identity:
        publishable = self.settings.supabase_publishable_key.get_secret_value()
        if not publishable:
            raise InputError(
                "Account connection is not configured on the server.",
                code="auth_not_configured",
                status=503,
            )
        try:
            header = jwt.get_unverified_header(token)
            algorithm = header.get("alg")
            if algorithm not in {"ES256", "RS256", "HS256"}:
                raise jwt.InvalidTokenError()
            # Legacy signing algorithms can exist even when modern API keys are used.
            # Their verification is delegated to the intended project's Auth server;
            # no legacy signing secret or legacy API key is accepted/configured.
            if algorithm != "HS256":
                kid = header.get("kid")
                if not isinstance(kid, str) or not kid or len(kid) > 256:
                    raise jwt.InvalidTokenError()
                jwk = await self._keys(kid)
                if not jwk:
                    raise jwt.InvalidTokenError()
                key = jwt.PyJWK.from_dict(jwk, algorithm=algorithm).key
                claims = jwt.decode(
                    token,
                    key,
                    algorithms=[algorithm],
                    audience="authenticated",
                    issuer=self.settings.supabase_url + "/auth/v1",
                    options={"require": ["sub", "exp", "iat", "iss", "aud"]},
                )
                if (
                    claims.get("role") != "authenticated"
                    or claims.get("is_anonymous") is True
                ):
                    raise jwt.InvalidTokenError()
            # Confirms the actual account, including deletion/disabled state. This is
            # also authoritative signature/expiry validation for symmetric tokens.
            response = await self.client.get(
                self.settings.supabase_url + "/auth/v1/user",
                headers={"apikey": publishable, "Authorization": "Bearer " + token},
            )
            if response.status_code in {401, 403}:
                raise jwt.InvalidTokenError()
            if response.status_code != 200 or len(response.content) > 65536:
                raise InputError(
                    "Account verification is temporarily unavailable.",
                    code="auth_unavailable",
                    status=503,
                )
            user = response.json()
            user_id = str(UUID(user["id"]))
            if algorithm != "HS256" and user_id != claims["sub"]:
                raise jwt.InvalidTokenError()
            if user.get("is_anonymous") or not user.get("email_confirmed_at"):
                raise InputError(
                    "Verify your email before using your workspace.",
                    code="email_verification_required",
                    status=403,
                )
            return Identity(
                user_id=user_id, email=user.get("email", ""), access_token=token
            )
        except InputError:
            raise
        except (jwt.PyJWTError, ValueError, TypeError, KeyError):
            raise InputError(
                "Your session is invalid or expired. Sign in again.",
                code="invalid_token",
                status=401,
            ) from None
        except httpx.HTTPError:
            raise InputError(
                "Account verification is temporarily unavailable.",
                code="auth_unavailable",
                status=503,
            ) from None


async def require_user(
    request: Request,
    _credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))
    ],
) -> Identity:
    authorization = request.headers.get("authorization", "")
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token or len(token) > 16384:
        raise InputError(
            "Sign in to access your workspace.",
            code="authentication_required",
            status=401,
        )
    user = await request.app.state.token_verifier.verify(token)
    jobs = getattr(request.app.state, "jobs", None)
    if jobs is not None:
        await jobs.access(user)
        path = request.url.path
        scope = (
            "admin"
            if path.startswith("/api/v1/admin")
            else "explain"
            if "explain" in path
            else "export"
            if path.endswith((".json", ".csv"))
            else "submit"
            if request.method == "POST" and ("/scans/" in path or "/project/" in path)
            else "stream"
            if path.endswith("/events")
            else "private"
        )
        limit = {
            "admin": 30,
            "explain": 10,
            "export": 60,
            "submit": 30,
            "stream": 12,
            "private": 180,
        }[scope]
        await jobs.rate(user, scope, limit)
    elif getattr(request.app.state, "access_repo", None) is not None:
        await request.app.state.access_repo.access(user.user_id)
    return user
