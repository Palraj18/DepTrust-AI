"""Operator-only provisioning. Requires explicit --confirm; no public promotion API."""

import argparse
import asyncio
from uuid import UUID

import httpx

from backend.app.config import Settings


async def main(user_id, confirm):
    if not confirm:
        print(
            "No privileges changed. Review the account UUID and rerun with --confirm to provision this existing verified account."
        )
        return
    settings = Settings()
    async with httpx.AsyncClient(timeout=15, trust_env=False) as client:
        headers = {"apikey": settings.supabase_secret_key.get_secret_value()}
        response = await client.get(
            settings.supabase_url + "/auth/v1/admin/users/" + user_id, headers=headers
        )
        if response.status_code != 200:
            raise RuntimeError("The intended account could not be verified.")
        user = response.json()
        if (
            not user.get("email_confirmed_at")
            or user.get("is_anonymous")
            or user.get("banned_until")
        ):
            raise RuntimeError(
                "Provision only a confirmed, enabled, non-anonymous account."
            )
        response = await client.post(
            settings.supabase_url + "/rest/v1/rpc/deptrust_provision_admin",
            headers=headers,
            json={"p_target": user_id, "p_confirmed": True},
        )
        response.raise_for_status()
        print(
            "Administrator role provisioned for the explicitly confirmed account; audit recorded. Refresh application access."
        )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--user", required=True, type=lambda x: str(UUID(x)))
    parser.add_argument("--confirm", action="store_true")
    args = parser.parse_args()
    asyncio.run(main(args.user, args.confirm))
