from clock import Clock


class CircuitOpenError(Exception):
    def __init__(self) -> None:
        super().__init__("Circuit open: the vendor is failing, not calling it")


class CircuitBreaker:
    """closed → open after N failures in a row → half-open after a pause: one trial call.

    The trial closes the circuit when it works and opens it again when it fails.
    """

    def __init__(self, failure_threshold: int, open_seconds: float, clock: Clock) -> None:
        self._failure_threshold = failure_threshold
        self._open_seconds = open_seconds
        self._clock = clock
        self._failures_in_a_row = 0
        self._opened_at: float | None = None
        self._is_trial_running = False

    def before_call(self) -> None:
        """Raises when the call must not be made."""
        if self._opened_at is None:
            return
        is_pause_over = self._clock.now() - self._opened_at >= self._open_seconds
        if not is_pause_over or self._is_trial_running:
            raise CircuitOpenError
        self._is_trial_running = True

    def on_success(self) -> None:
        self._failures_in_a_row = 0
        self._opened_at = None
        self._is_trial_running = False

    def on_failure(self) -> None:
        self._failures_in_a_row += 1
        self._is_trial_running = False
        if self._opened_at is not None or self._failures_in_a_row >= self._failure_threshold:
            self._opened_at = self._clock.now()

    def on_cancelled(self) -> None:
        """Our caller gave up, which says nothing about the vendor. Let the next call be the trial."""
        self._is_trial_running = False
