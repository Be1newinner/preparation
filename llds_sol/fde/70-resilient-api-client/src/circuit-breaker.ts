import type { Clock } from "../../../shared/clock.ts";

export class CircuitOpenError extends Error {
  constructor() {
    super("Circuit open: the vendor is failing, not calling it");
  }
}

/**
 * closed → open after N failures in a row → half-open after a pause: one trial call.
 * The trial closes the circuit when it works and opens it again when it fails.
 */
export class CircuitBreaker {
  private failuresInARow = 0;
  private openedAtMs: number | null = null;
  private isTrialRunning = false;
  private readonly failureThreshold: number;
  private readonly openMs: number;
  private readonly clock: Clock;

  constructor(failureThreshold: number, openMs: number, clock: Clock) {
    this.failureThreshold = failureThreshold;
    this.openMs = openMs;
    this.clock = clock;
  }

  /** Throws when the call must not be made. */
  beforeCall(): void {
    if (this.openedAtMs === null) return;
    const isPauseOver = this.clock.nowMs() - this.openedAtMs >= this.openMs;
    if (!isPauseOver || this.isTrialRunning) throw new CircuitOpenError();
    this.isTrialRunning = true;
  }

  onSuccess(): void {
    this.failuresInARow = 0;
    this.openedAtMs = null;
    this.isTrialRunning = false;
  }

  onFailure(): void {
    this.failuresInARow++;
    this.isTrialRunning = false;
    if (this.openedAtMs !== null || this.failuresInARow >= this.failureThreshold) {
      this.openedAtMs = this.clock.nowMs();
    }
  }
}
