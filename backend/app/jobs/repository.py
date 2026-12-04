"""Narrow service-only RPC interface. No user tokens or payloads enter the broker."""

import httpx

from ..errors import InputError

SAFE_FIELDS = {
    "id",
    "user_id",
    "kind",
    "scan_name",
    "state",
    "stage",
    "processed",
    "total",
    "created_at",
    "updated_at",
    "started_at",
    "completed_at",
    "expires_at",
    "attempts",
    "version",
    "error_code",
    "report_id",
    "source_report_id",
}


class JobRepository:
    def __init__(self, client, settings):
        self.client = client
        self.settings = settings

    async def rpc(self, name, payload):
        try:
            response = await self.client.post(
                self.settings.supabase_url + "/rest/v1/rpc/" + name,
                headers={
                    "apikey": self.settings.supabase_secret_key.get_secret_value()
                },
                json=payload,
            )
            if response.is_success:
                return response.json()
            code = "operations_unavailable"
            status = 503
            try:
                message = response.json().get("message", "")
            except ValueError:
                message = ""
            # Never echo raw database diagnostics, identifiers, source or secrets.
            allowed = {
                "account_disabled": 403,
                "admin_required": 403,
                "job_not_found": 404,
                "report_not_found": 404,
                "queue_full": 429,
                "user_job_limit": 429,
                "idempotency_conflict": 409,
                "job_not_retryable": 409,
                "confirmation_required": 422,
                "self_lockout_denied": 409,
                "invalid_role": 422,
                "account_not_found": 404,
            }
            if message in allowed:
                code = message
                status = allowed[message]
            raise InputError(code.replace("_", " ") + ".", code=code, status=status)
        except (httpx.HTTPError, ValueError):
            raise InputError(
                "Job storage is temporarily unavailable.",
                code="operations_unavailable",
                status=503,
            ) from None

    async def command(self, op, user=None, job=None, data=None):
        return await self.rpc(
            "deptrust_job_command",
            {"p_op": op, "p_user": user, "p_job": job, "p_data": data or {}},
        )

    async def admin(self, actor, op, target=None, data=None):
        return await self.rpc(
            "deptrust_admin_command",
            {"p_actor": actor, "p_op": op, "p_target": target, "p_data": data or {}},
        )

    async def access(self, user):
        return await self.command("access", user)

    async def public(self, row):
        return {k: v for k, v in row.items() if k in SAFE_FIELDS}
