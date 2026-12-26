from dataclasses import dataclass
from typing import Protocol

from contact import Contact


@dataclass(frozen=True)
class Page:
    contacts: list[Contact]
    cursor: str  # where to continue; keep it even on the last page, the next sync starts here
    has_more: bool


class ContactSource(Protocol):
    """The seam: one adapter per CRM."""

    @property
    def name(self) -> str: ...

    async def fetch_changes(self, cursor: str | None) -> Page:
        """None means from the beginning."""
        ...
