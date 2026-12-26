import random
from collections.abc import Callable
from dataclasses import dataclass
from email.utils import parsedate_to_datetime

from vendor_http import HttpRequest, HttpResponse

RETRYABLE_STATUSES = frozenset({408, 429, 500, 502, 503, 504})
IDEMPOTENT_METHODS = frozenset({"GET", "PUT", "DELETE"})


@dataclass(frozen=True)
class RetryPolicy:
    """Decides what to retry and how long to wait. No I/O."""

    max_attempts: int
    base_delay: float
    max_delay: float
    random: Callable[[], float] = random.random

    def can_retry(self, request: HttpRequest, response: HttpResponse | None) -> bool:
        """response is None after a timeout or a network error."""
        if response is not None:
            if response.status == 429:
                return True  # refused before doing any work, so always safe
            if response.status not in RETRYABLE_STATUSES:
                return False
        # We don't know if the vendor did the work, so repeating must be harmless
        return request.method in IDEMPOTENT_METHODS or request.idempotency_key is not None

    def delay(self, attempt: int, response: HttpResponse | None, now: float) -> float:
        """The vendor's Retry-After wins. Otherwise exponential backoff with full jitter."""
        if response is not None:
            asked = parse_retry_after(response.headers.get("retry-after"), now)
            if asked is not None:
                return asked
        return self.random() * min(self.max_delay, self.base_delay * 2 ** (attempt - 1))


def parse_retry_after(header: str | None, now: float) -> float | None:
    """Retry-After is either seconds or an HTTP date."""
    if not header:
        return None
    if header.strip().isdecimal():
        return float(header)
    try:
        return max(0.0, parsedate_to_datetime(header).timestamp() - now)
    except ValueError:
        return None
