from __future__ import annotations

from collections import defaultdict
from typing import Any


class MemoryStore:
    def __init__(self) -> None:
        self._store: dict[str, dict[str, Any]] = defaultdict(dict)

    def get(self, session_id: str | None) -> dict[str, Any]:
        if not session_id:
            return {}
        return self._store.get(session_id, {})

    def set(self, session_id: str | None, state: dict[str, Any]) -> None:
        if session_id:
            self._store[session_id] = state

    def clear(self, session_id: str | None) -> None:
        if session_id and session_id in self._store:
            del self._store[session_id]


global_store = MemoryStore()
