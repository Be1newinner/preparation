import type { StoredEvent, WebhookEvent } from "../entities/webhook-event.ts";

export interface EventStore {
  /** False when the id was already there. In SQL: INSERT … ON CONFLICT DO NOTHING. */
  insertIfNew(event: WebhookEvent): Promise<boolean>;
  find(eventId: string): Promise<StoredEvent | undefined>;
  listUnfinished(): Promise<StoredEvent[]>;
  update(eventId: string, change: Partial<Omit<StoredEvent, "event">>): Promise<void>;
}

export class InMemoryEventStore implements EventStore {
  private readonly events = new Map<string, StoredEvent>();

  async insertIfNew(event: WebhookEvent): Promise<boolean> {
    if (this.events.has(event.id)) return false;
    this.events.set(event.id, { event, status: "received", attempts: 0, lastError: null });
    return true;
  }

  async find(eventId: string): Promise<StoredEvent | undefined> {
    return this.events.get(eventId);
  }

  async listUnfinished(): Promise<StoredEvent[]> {
    return [...this.events.values()].filter((e) => e.status === "received");
  }

  async update(eventId: string, change: Partial<Omit<StoredEvent, "event">>): Promise<void> {
    const stored = this.events.get(eventId);
    if (!stored) throw new Error(`Unknown event ${eventId}`);
    this.events.set(eventId, { ...stored, ...change });
  }
}
