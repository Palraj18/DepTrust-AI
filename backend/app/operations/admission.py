"""Fail-closed distributed admission for expensive synchronous requests."""

import asyncio
import logging
from typing import Annotated
from uuid import uuid4

from fastapi import Depends, Request

from ..auth import Identity, require_user
from ..errors import InputError


async def scan_user(request: Request, user: Annotated[Identity, Depends(require_user)]):
    repo = getattr(request.app.state, "access_repo", None)
    if (
        repo is None
    ):  # Explicit isolated test repository / unconfigured local application.
        yield user
        return
    from .invalidation import synchronize

    await synchronize(request.app)
    token = str(uuid4())
    payload = {"p_user": user.user_id, "p_token": token, "p_release": False}
    allowed = await repo.rpc("deptrust_request_capacity", payload)
    if not allowed:
        raise InputError(
            "An expensive request is already running. Retry shortly or queue this scan.",
            code="scan_capacity",
            status=429,
        )
    try:
        async with asyncio.timeout(300):
            yield user
    finally:
        try:
            await asyncio.shield(
                repo.rpc("deptrust_request_capacity", {**payload, "p_release": True})
            )
        except Exception:  # noqa: BLE001 - fail closed until the bounded slot expires
            logging.getLogger("deptrust").warning("request_capacity_release_delayed")
