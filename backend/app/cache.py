from collections import OrderedDict
from dataclasses import dataclass
from time import monotonic
from typing import Generic, TypeVar

T = TypeVar("T")


@dataclass
class Entry(Generic[T]):
    value: T
    expires: float
    size: int


class BoundedCache(Generic[T]):
    """Single-event-loop LRU/TTL cache bounded by count AND serialized bytes."""

    def __init__(self, max_entries: int, max_bytes: int):
        self.max_entries = max_entries
        self.max_bytes = max_bytes
        self.entries: OrderedDict[str, Entry[T]] = OrderedDict()
        self.bytes = 0

    def _remove(self, key: str) -> None:
        entry = self.entries.pop(key, None)
        if entry:
            self.bytes -= entry.size

    def get(self, key: str) -> T | None:
        entry = self.entries.get(key)
        if entry is None:
            return None
        if entry.expires <= monotonic():
            self._remove(key)
            return None
        self.entries.move_to_end(key)
        return entry.value

    def put(self, key: str, value: T, ttl: float, size: int) -> None:
        self._remove(key)
        if ttl <= 0 or size > self.max_bytes:
            return
        for old in list(self.entries):
            if self.entries[old].expires <= monotonic():
                self._remove(old)
        while self.entries and (len(self.entries) >= self.max_entries or self.bytes + size > self.max_bytes):
            self._remove(next(iter(self.entries)))
        self.entries[key] = Entry(value, monotonic() + ttl, size)
        self.bytes += size
