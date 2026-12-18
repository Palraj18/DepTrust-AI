"""Private, TTL-bound job input storage using the Supabase Storage REST API."""

import hashlib
import json
import time
from datetime import UTC, datetime
from threading import Lock
from urllib.parse import quote
from uuid import UUID, uuid4

import httpx

from ..errors import InputError


class SupabaseInputStore:
    """Server-only object storage for durable job payloads on ephemeral hosts.

    Objects are private, scoped beneath their Supabase user ID, named by random
    UUIDs, integrity checked, size bounded, and removed after the local job TTL.
    The secret key is never included in errors or logs.
    """

    def __init__(self, settings, *, transport=None, total_bytes=268435456, ttl=3600):
        self.url = settings.supabase_url.rstrip("/")
        self.bucket = settings.job_input_bucket
        self.secret = settings.supabase_secret_key.get_secret_value()
        self.total_bytes = total_bytes
        self.ttl = ttl
        self._lock = Lock()
        self._client = httpx.Client(
            transport=transport,
            trust_env=False,
            timeout=httpx.Timeout(20, connect=5),
            headers={
                "apikey": self.secret,
                "Authorization": f"Bearer {self.secret}",
            },
        )

    def _endpoint(self, path):
        return f"{self.url}/storage/v1/{path}"

    @staticmethod
    def _key(user, ref):
        return f"{UUID(str(user))}/{UUID(str(ref))}.json"

    def _request(self, method, path, **kwargs):
        try:
            response = self._client.request(method, self._endpoint(path), **kwargs)
        except httpx.HTTPError:
            raise InputError("Temporary input storage is unavailable.", status=503) from None
        return response

    def _object_path(self, key):
        return f"object/{quote(self.bucket, safe='')}/{quote(key, safe='/')}"

    def validate(self):
        response = self._request("GET", f"bucket/{quote(self.bucket, safe='')}")
        if not response.is_success:
            raise InputError("Temporary input storage is unavailable.", status=503)

    def _info(self, key):
        response = self._request("GET", f"object/info/{self._object_path(key)[7:]}")
        if response.status_code == 404:
            return None
        if not response.is_success:
            raise InputError("Temporary input storage is unavailable.", status=503)
        try:
            body = response.json()
            info = body[0] if isinstance(body, list) else body
            created = datetime.fromisoformat(
                str(info["created_at"]).replace("Z", "+00:00")
            ).astimezone(UTC)
        except (ValueError, KeyError, TypeError, IndexError):
            raise InputError("Temporary input metadata is unavailable.", status=503) from None
        return created

    def _list(self, prefix, offset):
        response = self._request(
            "POST",
            f"object/list/{quote(self.bucket, safe='')}",
            json={
                "prefix": prefix,
                "limit": 100,
                "offset": offset,
                "sortBy": {"column": "name", "order": "asc"},
            },
        )
        if not response.is_success:
            raise InputError("Temporary input storage is unavailable.", status=503)
        try:
            rows = response.json()
            if not isinstance(rows, list):
                raise ValueError()
            return rows
        except (ValueError, TypeError):
            raise InputError("Temporary input metadata is unavailable.", status=503) from None

    def _all_files(self):
        files = []
        folders = []
        offset = 0
        while offset < 2000:
            rows = self._list("", offset)
            folders.extend(r.get("name", "") for r in rows if r.get("id") is None)
            files.extend(r for r in rows if r.get("id") is not None)
            if len(rows) < 100:
                break
            offset += len(rows)
        for owner in folders:
            try:
                owner = str(UUID(owner))
            except (ValueError, TypeError):
                continue
            offset = 0
            while offset < 2000:
                rows = self._list(owner, offset)
                files.extend(
                    {**row, "_key": f"{owner}/{row.get('name', '')}"}
                    for row in rows
                    if row.get("id") is not None
                )
                if len(rows) < 100:
                    break
                offset += len(rows)
        if len(files) > 2000:
            raise InputError("Temporary input capacity reached.", status=429)
        return files

    def put(self, user, payload):
        raw = json.dumps(
            payload, sort_keys=True, separators=(",", ":"), ensure_ascii=True
        ).encode()
        if len(raw) > 16 * 1024 * 1024:
            raise InputError("Background input is too large.", status=413)
        owner = str(UUID(str(user)))
        ref = str(uuid4())
        key = self._key(owner, ref)
        with self._lock:
            files = self._all_files()
            used = sum(int((f.get("metadata") or {}).get("size", 0)) for f in files)
            owner_used = sum(
                int((f.get("metadata") or {}).get("size", 0))
                for f in files
                if f.get("_key", "").startswith(owner + "/")
            )
            if len(files) >= 1500 or used > self.total_bytes - len(raw):
                raise InputError("Temporary input capacity reached.", status=429)
            if owner_used > 64 * 1024 * 1024 - len(raw):
                raise InputError("Your temporary input limit is reached.", status=429)
            response = self._request(
                "POST",
                self._object_path(key),
                content=raw,
                headers={"Content-Type": "application/json", "x-upsert": "false"},
            )
        if not response.is_success:
            status = 429 if response.status_code == 413 else 503
            raise InputError("Temporary input storage is unavailable.", status=status)
        return ref, hashlib.sha256(raw).hexdigest()

    def read(self, user, ref, sha):
        key = self._key(user, ref)
        created = self._info(key)
        if created is None or (datetime.now(UTC) - created).total_seconds() > self.ttl:
            raise InputError(
                "Temporary input expired or failed integrity checks.",
                code="input_expired",
                status=410,
            )
        response = self._request("GET", self._object_path(key))
        if response.status_code == 404:
            response.close()
            raise InputError(
                "Temporary input expired or failed integrity checks.",
                code="input_expired",
                status=410,
            )
        if not response.is_success:
            raise InputError("Temporary input storage is unavailable.", status=503)
        raw = response.content
        response.close()
        if len(raw) > 16 * 1024 * 1024 or hashlib.sha256(raw).hexdigest() != sha:
            raise InputError(
                "Temporary input expired or failed integrity checks.",
                code="input_expired",
                status=410,
            )
        try:
            return json.loads(raw)
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise InputError(
                "Temporary input expired or failed integrity checks.",
                code="input_expired",
                status=410,
            ) from None

    def exists(self, user, ref):
        key = self._key(user, ref)
        try:
            created = self._info(key)
            return created is not None and (datetime.now(UTC) - created).total_seconds() <= self.ttl
        except InputError:
            return False

    def delete(self, user, ref):
        key = self._key(user, ref)
        response = self._request(
            "POST",
            f"object/{quote(self.bucket, safe='')}",
            json={"prefixes": [key]},
        )
        if not response.is_success and response.status_code != 404:
            raise InputError("Temporary input storage is unavailable.", status=503)

    def cleanup_expired(self):
        cutoff = time.time() - self.ttl
        expired = []
        for row in self._all_files():
            key = row.get("_key")
            timestamp = row.get("created_at") or row.get("updated_at")
            if not key or not timestamp:
                continue
            try:
                created = datetime.fromisoformat(str(timestamp).replace("Z", "+00:00"))
                if created.timestamp() < cutoff:
                    expired.append(key)
            except (ValueError, TypeError):
                continue
        removed = 0
        for start in range(0, len(expired), 1000):
            batch = expired[start : start + 1000]
            response = self._request(
                "POST",
                f"object/{quote(self.bucket, safe='')}",
                json={"prefixes": batch},
            )
            if not response.is_success:
                raise InputError("Temporary input storage is unavailable.", status=503)
            removed += len(batch)
        return removed

    def close(self):
        self._client.close()
