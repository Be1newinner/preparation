from collections.abc import Callable, Mapping

from event_store import EventStore
from webhook_event import EventStatus, StoredEvent, WebhookEvent

# Must be safe to run twice: a crash after it, before the status is saved, repeats it
EventHandler = Callable[[WebhookEvent], None]


class EventProcessor:
    """The seam: one handler per event type. Run it from a worker or a timer, one at a time."""

    def __init__(self, store: EventStore, handlers: Mapping[str, EventHandler], max_attempts: int) -> None:
        self._store = store
        self._handlers = handlers
        self._max_attempts = max_attempts
        self._applied_versions: dict[str, int] = {}

    def process_pending(self) -> None:
        for stored in self._store.list_unfinished():
            self._process(stored)

    def replay(self, event_id: str) -> None:
        """For support: run a failed event again after the bug is fixed."""
        stored = self._store.find(event_id)
        if stored is None or stored.status is not EventStatus.FAILED:
            raise ValueError(f"Event {event_id} hasn't failed")
        self._store.update(event_id, status=EventStatus.RECEIVED, attempts=0, last_error=None)
        self.process_pending()

    def _process(self, stored: StoredEvent) -> None:
        event = stored.event
        if event.version <= self._applied_versions.get(event.object_id, 0):
            self._store.update(event.id, status=EventStatus.IGNORED_STALE)
            return
        attempts = stored.attempts + 1
        try:
            handler = self._handlers.get(event.type)
            if handler:  # unknown types are fine: vendors add new ones
                handler(event)
        except Exception as error:
            status = EventStatus.FAILED if attempts >= self._max_attempts else EventStatus.RECEIVED
            self._store.update(event.id, status=status, attempts=attempts, last_error=str(error))
        else:
            self._applied_versions[event.object_id] = event.version
            self._store.update(event.id, status=EventStatus.PROCESSED, attempts=attempts, last_error=None)
