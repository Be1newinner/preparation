import asyncio
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[3] / "shared"))  # checks.py and clock.py

from dataclasses import replace

from api_client import ApiClient
from checks import check, check_raises_async
from circuit_breaker import CircuitBreaker, CircuitOpenError
from clock import FakeClock
from retry_policy import RetryPolicy
from vendor_http import HttpError, HttpRequest, HttpResponse


class FakeVendor:
    """Gives these answers in order, then 200s."""

    def __init__(self, *answers: HttpResponse | Exception) -> None:
        self._answers = list(answers)
        self.calls = 0

    async def __call__(self, request: HttpRequest) -> HttpResponse:
        self.calls += 1
        answer = self._answers.pop(0) if self._answers else HttpResponse(200)
        if isinstance(answer, Exception):
            raise answer
        return answer


class Setup:
    def __init__(self, *answers: HttpResponse | Exception, failure_threshold: int = 10) -> None:
        self.vendor = FakeVendor(*answers)
        self.clock = FakeClock()
        self.waits: list[float] = []
        self.client = ApiClient(
            self.vendor,
            RetryPolicy(max_attempts=3, base_delay=0.1, max_delay=1, random=lambda: 1),
            CircuitBreaker(failure_threshold, 5, self.clock),
            self.clock,
            timeout=0.02,
            max_wait=60,
            sleep=self._sleep,
        )

    async def _sleep(self, seconds: float) -> None:
        self.waits.append(seconds)


GET = HttpRequest("GET", "/orders")
POST = HttpRequest("POST", "/orders", body={})


async def hang(_request: HttpRequest) -> HttpResponse:
    await asyncio.Event().wait()
    raise AssertionError("unreachable")


async def main() -> None:
    flaky = Setup(HttpResponse(503), ConnectionError("socket closed"))
    check("a flaky GET succeeds on the third try", (await flaky.client.send(GET)).status, 200)
    check("backoff doubles", flaky.waits, [0.1, 0.2])

    down = Setup(*[HttpResponse(500)] * 3)
    await check_raises_async("gives up after max_attempts", down.client.send(GET), HttpError, "500")
    check("exactly 3 calls", down.vendor.calls, 3)

    bad_request = Setup(HttpResponse(400))
    await check_raises_async("a 400 isn't retried", bad_request.client.send(GET), HttpError, "400")
    check("one call", bad_request.vendor.calls, 1)

    limited = Setup(HttpResponse(429, {"retry-after": "7"}))
    await limited.client.send(POST)
    check("a 429 waits as long as Retry-After says", limited.waits, [7])
    dated = Setup(HttpResponse(429, {"retry-after": "Thu, 01 Jan 1970 00:00:09 GMT"}))
    await dated.client.send(GET)
    check("Retry-After can also be a date", dated.waits, [9])
    far_away = Setup(HttpResponse(429, {"retry-after": "3600"}))
    await check_raises_async("but it doesn't wait for an hour", far_away.client.send(GET), HttpError, "429")

    unsafe = Setup(HttpResponse(500))
    await check_raises_async("a plain POST isn't repeated after a 500", unsafe.client.send(POST), HttpError, "500")
    safe = Setup(HttpResponse(500))
    with_key = replace(POST, idempotency_key="k1")
    check("with an idempotency key it is", (await safe.client.send(with_key)).status, 200)

    broken = Setup(HttpResponse(500), HttpResponse(500), failure_threshold=2)
    await check_raises_async("the circuit opens after 2 failures", broken.client.send(GET), CircuitOpenError)
    await check_raises_async("and the vendor isn't called", broken.client.send(GET), CircuitOpenError)
    check("still 2 calls", broken.vendor.calls, 2)
    broken.clock.advance(5)
    check("after a pause one trial call closes it", (await broken.client.send(GET)).status, 200)

    clock = FakeClock()
    breaker = CircuitBreaker(1, 5, clock)
    one_try = RetryPolicy(max_attempts=1, base_delay=1, max_delay=1)
    hanging = ApiClient(hang, one_try, breaker, clock, timeout=0.02, max_wait=1)
    await check_raises_async("a hanging call times out", hanging.send(GET), TimeoutError)
    clock.advance(5)
    trial = asyncio.create_task(hanging.send(GET))
    await asyncio.sleep(0)  # let the trial call start
    trial.cancel()
    await check_raises_async("a cancelled trial call stays cancelled", trial, asyncio.CancelledError)
    await check_raises_async("and doesn't block the next trial", hanging.send(GET), TimeoutError)


asyncio.run(main())
