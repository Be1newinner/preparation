from dataclasses import replace
from typing import Any, Protocol

from webhook_event import EventStatus, StoredEvent, WebhookEvent


class EventStore(Protocol):
    def insert_if_new(self, event: WebhookEvent) -> bool:
        """False when the id was already there. In SQL: INSERT … ON CONFLICT DO NOTHING."""
        ...

    def find(self, event_id: str) -> StoredEvent | None: ...

    def list_unfinished(self) -> list[StoredEvent]: ...

    def update(self, event_id: str, **changes: Any) -> None: ...


class InMemoryEventStore:
    def __init__(self) -> None:
        self._events: dict[str, StoredEvent] = {}

    def insert_if_new(self, event: WebhookEvent) -> bool:
        if event.id in self._events:
            return False
        self._events[event.id] = StoredEvent(event)
        return True

    def find(self, event_id: str) -> StoredEvent | None:
        return self._events.get(event_id)

    def list_unfinished(self) -> list[StoredEvent]:
        return [e for e in self._events.values() if e.status is EventStatus.RECEIVED]

    def update(self, event_id: str, **changes: Any) -> None:
        self._events[event_id] = replace(self._events[event_id], **changes)
