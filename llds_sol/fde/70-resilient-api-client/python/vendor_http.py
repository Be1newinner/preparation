from collections.abc import Awaitable, Callable, Mapping
from dataclasses import dataclass, field


@dataclass(frozen=True)
class HttpRequest:
    method: str
    path: str
    body: object = None
    # Makes a POST or PATCH safe to retry, if the vendor supports it
    idempotency_key: str | None = None


@dataclass(frozen=True)
class HttpResponse:
    status: int
    headers: Mapping[str, str] = field(default_factory=dict)  # lower-case names
    body: object = None


# The real one wraps httpx or aiohttp. A timeout cancels it, so it needs no timeout argument.
Transport = Callable[[HttpRequest], Awaitable[HttpResponse]]


class HttpError(Exception):
    def __init__(self, status: int) -> None:
        super().__init__(f"Vendor answered {status}")
        self.status = status
