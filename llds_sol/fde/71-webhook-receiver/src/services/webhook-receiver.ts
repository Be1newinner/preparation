import { parseEvent } from "../entities/webhook-event.ts";
import type { EventStore } from "../repositories/event-store.ts";
import type { SignatureVerifier } from "./signature-verifier.ts";

export interface IncomingWebhook {
  /** The exact bytes received. Parsing and re-stringifying would change the signature. */
  rawBody: string;
  timestampMs: number;
  signature: string;
}

/** Does as little as possible: verify, save, answer. The work happens later in EventProcessor. */
export class WebhookReceiver {
  private readonly verifier: SignatureVerifier;
  private readonly store: EventStore;

  constructor(verifier: SignatureVerifier, store: EventStore) {
    this.verifier = verifier;
    this.store = store;
  }

  /** Returns the HTTP status to answer with. */
  async receive({ rawBody, timestampMs, signature }: IncomingWebhook): Promise<200 | 400 | 401> {
    if (!this.verifier.isValid(rawBody, timestampMs, signature)) return 401;
    const event = parseEvent(rawBody);
    if (!event) return 400;
    await this.store.insertIfNew(event);
    return 200; // also for a duplicate: any other answer makes the sender retry forever
  }
}
