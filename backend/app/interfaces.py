"""Extension boundaries, deliberately not connected to cloud or trained models."""

from typing import Protocol

from .models import Ecosystem, ScanReport


class AuthenticatedHistory(Protocol):
    async def save(self, *, verified_user_id: str, report: ScanReport) -> None: ...
    async def get(self, *, verified_user_id: str, scan_id: str) -> ScanReport | None: ...


class LexicalBaseline(Protocol):
    # Only lexical identity is accepted. Registry existence/status is NOT an input.
    def predict_name(self, *, ecosystem: Ecosystem, canonical_name: str) -> float: ...
