import json
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[3] / "shared"))  # checks.py and clock.py

from dataclasses import replace

from checks import check, check_raises
from clock import FakeClock
from event_processor import EventProcessor
from event_store import InMemoryEventStore
from signature_verifier import SignatureVerifier, sign
from webhook_event import StoredEvent, WebhookEvent
from webhook_receiver import IncomingWebhook, WebhookReceiver

SECRET = "demo-secret"
clock = FakeClock(1_000_000)
store = InMemoryEventStore()
receiver = WebhookReceiver(SignatureVerifier(SECRET, 60, clock), store)


class OrderHandler:
    def __init__(self) -> None:
        self.statuses: dict[str, str] = {}
        self.calls = 0
        self.is_broken = False

    def __call__(self, event: WebhookEvent) -> None:
        self.calls += 1
        if self.is_broken:
            raise RuntimeError("database down")
        self.statuses[event.object_id] = event.payload["status"]


orders = OrderHandler()
processor = EventProcessor(store, {"order.updated": orders}, max_attempts=2)


def signed(raw_body: bytes) -> IncomingWebhook:
    timestamp = int(clock.now())
    return IncomingWebhook(raw_body, timestamp, sign(SECRET, timestamp, raw_body))


def webhook(id_: str, version: object, status: str, type_: str = "order.updated") -> IncomingWebhook:
    body = {"id": id_, "type": type_, "objectId": "o1", "version": version, "payload": {"status": status}}
    return signed(json.dumps(body).encode())


def saved(event_id: str) -> StoredEvent:
    stored = store.find(event_id)
    assert stored is not None
    return stored


shipped = webhook("e2", 2, "shipped")
tampered = replace(shipped, raw_body=shipped.raw_body.replace(b"shipped", b"refunded"))
check("a tampered body is refused", receiver.receive(tampered), 401)
check("a bad signature is refused", receiver.receive(replace(shipped, signature="é")), 401)
check("a signed but malformed body is a 400", receiver.receive(signed(b"{}")), 400)
check("so is one that isn't JSON", receiver.receive(signed(b"\xff")), 400)
check("true isn't a version number", receiver.receive(webhook("e0", True, "paid")), 400)

check("a valid event is accepted before any work is done", (receiver.receive(shipped), orders.calls), (200, 0))
check("a duplicate also gets a 200", receiver.receive(shipped), 200)
processor.process_pending()
check("but is processed once", (orders.calls, orders.statuses["o1"]), (1, "shipped"))

receiver.receive(webhook("e1", 1, "paid"))
processor.process_pending()
check("a late, older event doesn't undo a newer one", (orders.statuses["o1"], saved("e1").status), ("shipped", "ignored-stale"))

orders.is_broken = True
receiver.receive(webhook("e3", 3, "delivered"))
processor.process_pending()
check("a failure is retried later", saved("e3").status, "received")
processor.process_pending()
check("then parked as failed, with the reason", (saved("e3").status, saved("e3").last_error), ("failed", "database down"))
orders.is_broken = False
processor.replay("e3")
check("replay works after the fix", orders.statuses["o1"], "delivered")
check_raises("only failed events can be replayed", lambda: processor.replay("e2"), ValueError, "hasn't failed")

receiver.receive(webhook("e4", 4, "", "order.archived"))
processor.process_pending()
check("an unknown event type isn't an error", saved("e4").status, "processed")
clock.advance(61)
check("an old captured request is refused", receiver.receive(shipped), 401)
