import asyncio
from collections.abc import Awaitable, Callable
from itertools import count

from circuit_breaker import CircuitBreaker
from clock import Clock
from retry_policy import RetryPolicy
from vendor_http import HttpError, HttpRequest, HttpResponse, Transport


class ApiClient:
    def __init__(
        self,
        transport: Transport,
        retry_policy: RetryPolicy,
        breaker: CircuitBreaker,
        clock: Clock,
        *,
        timeout: float,
        max_wait: float,  # longer waits are given up on, so a caller never hangs for an hour
        sleep: Callable[[float], Awaitable[None]] = asyncio.sleep,
    ) -> None:
        self._transport = transport
        self._retry_policy = retry_policy
        self._breaker = breaker
        self._clock = clock
        self._timeout = timeout
        self._max_wait = max_wait
        self._sleep = sleep

    async def send(self, request: HttpRequest) -> HttpResponse:
        """Returns a 2xx/3xx response, or raises the last error."""
        for attempt in count(1):
            self._breaker.before_call()  # outside the try: an open circuit must not be retried or counted
            response: HttpResponse | None = None
            try:
                response = await self._call(request)
                if response.status < 400:
                    return response
                failure: Exception = HttpError(response.status)
            except Exception as error:
                failure = error

            if attempt >= self._retry_policy.max_attempts or not self._retry_policy.can_retry(request, response):
                raise failure
            delay = self._retry_policy.delay(attempt, response, self._clock.now())
            if delay > self._max_wait:
                raise failure
            await self._sleep(delay)
        raise AssertionError("unreachable")  # count() never ends

    async def _call(self, request: HttpRequest) -> HttpResponse:
        """One call with a timeout. Tells the breaker how it went."""
        try:
            async with asyncio.timeout(self._timeout):
                response = await self._transport(request)
        except asyncio.CancelledError:  # not an Exception, so the next branch would miss it
            self._breaker.on_cancelled()
            raise
        except Exception:
            self._breaker.on_failure()
            raise
        # A 4xx is our mistake, not a sick vendor
        if response.status >= 500:
            self._breaker.on_failure()
        else:
            self._breaker.on_success()
        return response
