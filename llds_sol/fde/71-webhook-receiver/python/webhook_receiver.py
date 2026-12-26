from dataclasses import dataclass
from http import HTTPStatus

from event_store import EventStore
from signature_verifier import SignatureVerifier
from webhook_event import parse_event


@dataclass(frozen=True)
class IncomingWebhook:
    raw_body: bytes  # exactly as received: parsing and dumping again would change the signature
    timestamp: int
    signature: str


class WebhookReceiver:
    """Does as little as possible: verify, save, answer. The work happens later in EventProcessor."""

    def __init__(self, verifier: SignatureVerifier, store: EventStore) -> None:
        self._verifier = verifier
        self._store = store

    def receive(self, webhook: IncomingWebhook) -> HTTPStatus:
        if not self._verifier.is_valid(webhook.raw_body, webhook.timestamp, webhook.signature):
            return HTTPStatus.UNAUTHORIZED
        event = parse_event(webhook.raw_body)
        if event is None:
            return HTTPStatus.BAD_REQUEST
        self._store.insert_if_new(event)
        return HTTPStatus.OK  # also for a duplicate: any other answer makes the sender retry forever
