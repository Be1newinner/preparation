export interface WebhookEvent {
  id: string;
  type: string;
  /** What it is about, for example an order id. */
  objectId: string;
  /** Grows with every change to that object. Used to ignore late, older events. */
  version: number;
  payload: Record<string, unknown>;
}

export type EventStatus = "received" | "processed" | "ignored-stale" | "failed";

export interface StoredEvent {
  event: WebhookEvent;
  status: EventStatus;
  attempts: number;
  lastError: string | null;
}

export function parseEvent(rawBody: string): WebhookEvent | null {
  try {
    const value = JSON.parse(rawBody) as Partial<WebhookEvent> | null;
    const isValid =
      typeof value?.id === "string" &&
      typeof value.type === "string" &&
      typeof value.objectId === "string" &&
      Number.isInteger(value.version) &&
      typeof value.payload === "object" &&
      value.payload !== null;
    return isValid ? (value as WebhookEvent) : null;
  } catch {
    return null;
  }
}
