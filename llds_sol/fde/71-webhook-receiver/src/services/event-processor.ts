import type { StoredEvent, WebhookEvent } from "../entities/webhook-event.ts";
import type { EventStore } from "../repositories/event-store.ts";

/** Must be safe to run twice: a crash after it, before the status is saved, repeats it. */
export type EventHandler = (event: WebhookEvent) => Promise<void>;

/** The seam: one handler per event type. Run it from a worker or a timer, one at a time. */
export class EventProcessor {
  private readonly appliedVersions = new Map<string, number>();
  private readonly store: EventStore;
  private readonly handlers: ReadonlyMap<string, EventHandler>;
  private readonly maxAttempts: number;

  constructor(store: EventStore, handlers: Record<string, EventHandler>, maxAttempts: number) {
    this.store = store;
    this.handlers = new Map(Object.entries(handlers));
    this.maxAttempts = maxAttempts;
  }

  async processPending(): Promise<void> {
    for (const stored of await this.store.listUnfinished()) await this.process(stored);
  }

  /** For support: run a failed event again after the bug is fixed. */
  async replay(eventId: string): Promise<void> {
    const stored = await this.store.find(eventId);
    if (stored?.status !== "failed") throw new Error(`Event ${eventId} hasn't failed`);
    await this.store.update(eventId, { status: "received", attempts: 0, lastError: null });
    await this.processPending();
  }

  private async process({ event, attempts }: StoredEvent): Promise<void> {
    if (event.version <= (this.appliedVersions.get(event.objectId) ?? 0)) {
      await this.store.update(event.id, { status: "ignored-stale" });
      return;
    }
    try {
      await this.handlers.get(event.type)?.(event); // unknown types are fine: vendors add new ones
      this.appliedVersions.set(event.objectId, event.version);
      await this.store.update(event.id, { status: "processed", attempts: attempts + 1, lastError: null });
    } catch (error) {
      const isOutOfAttempts = attempts + 1 >= this.maxAttempts;
      await this.store.update(event.id, {
        status: isOutOfAttempts ? "failed" : "received",
        attempts: attempts + 1,
        lastError: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
