from collections.abc import Iterable
from typing import Protocol

from contact import Contact


class ContactRepository(Protocol):
    async def save_page(self, source_name: str, contacts: Iterable[Contact], cursor: str) -> int:
        """Writes the contacts and the cursor together: both or neither. Returns how many changed."""
        ...

    async def load_cursor(self, source_name: str) -> str | None: ...


class InMemoryContactRepository:
    def __init__(self) -> None:
        self._contacts: dict[tuple[str, str], Contact] = {}
        self._cursors: dict[str, str] = {}

    async def save_page(self, source_name: str, contacts: Iterable[Contact], cursor: str) -> int:
        applied = 0
        for contact in contacts:
            key = (source_name, contact.id)
            current = self._contacts.get(key)
            if current and current.updated_at >= contact.updated_at:
                continue  # we already have this or newer
            self._contacts[key] = contact  # deletes stay as tombstones, so an old update can't bring them back
            applied += 1
        self._cursors[source_name] = cursor
        return applied

    async def load_cursor(self, source_name: str) -> str | None:
        return self._cursors.get(source_name)

    def live_contacts(self) -> list[Contact]:
        return [c for c in self._contacts.values() if not c.is_deleted]
