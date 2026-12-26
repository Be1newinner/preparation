import json
from dataclasses import dataclass
from enum import StrEnum
from typing import Any


@dataclass(frozen=True)
class WebhookEvent:
    id: str
    type: str
    object_id: str  # what it is about, for example an order id
    version: int  # grows with every change to that object; used to ignore late, older events
    payload: dict[str, Any]


class EventStatus(StrEnum):
    RECEIVED = "received"
    PROCESSED = "processed"
    IGNORED_STALE = "ignored-stale"
    FAILED = "failed"


@dataclass(frozen=True)
class StoredEvent:
    event: WebhookEvent
    status: EventStatus = EventStatus.RECEIVED
    attempts: int = 0
    last_error: str | None = None


def parse_event(raw_body: bytes) -> WebhookEvent | None:
    try:
        value = json.loads(raw_body)
    except ValueError:  # covers bad JSON and bad UTF-8
        return None
    match value:
        # bool is a kind of int in Python, so int() alone would accept true
        case {
            "id": str(id_),
            "type": str(type_),
            "objectId": str(object_id),
            "version": int(version),
            "payload": dict(payload),
        } if not isinstance(version, bool):
            return WebhookEvent(id_, type_, object_id, version, payload)
        case _:
            return None
