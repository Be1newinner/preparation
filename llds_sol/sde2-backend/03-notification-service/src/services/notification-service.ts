import { PermanentDeliveryError, type Channel } from "../channels/channel.ts";
import type { ChannelName, DeliveryResult, Notification } from "../entities/notification.ts";
import type { RecipientRepository } from "../repositories/recipient-repository.ts";
import type { RetryPolicy } from "./retry-policy.ts";

export type Sleep = (ms: number) => Promise<void>;

export class NotificationService {
  private readonly channels: Map<ChannelName, Channel>;
  /** Holds the promise, so two calls at the same moment also share one delivery. */
  private readonly deliveries = new Map<string, Promise<DeliveryResult[]>>();
  private readonly recipients: RecipientRepository;
  private readonly retryPolicy: RetryPolicy;
  private readonly sleep: Sleep;

  constructor(channels: Channel[], recipients: RecipientRepository, retryPolicy: RetryPolicy, sleep: Sleep) {
    this.channels = new Map(channels.map((c) => [c.name, c]));
    this.recipients = recipients;
    this.retryPolicy = retryPolicy;
    this.sleep = sleep;
  }

  notify(notification: Notification): Promise<DeliveryResult[]> {
    const existing = this.deliveries.get(notification.id);
    if (existing) return existing;
    const delivery = this.deliverToAll(notification);
    this.deliveries.set(notification.id, delivery);
    // Nothing was sent if this rejects (unknown user), so the caller may try again
    delivery.catch(() => this.deliveries.delete(notification.id));
    return delivery;
  }

  private async deliverToAll(notification: Notification): Promise<DeliveryResult[]> {
    const recipient = await this.recipients.findById(notification.userId);
    if (!recipient) throw new Error(`Unknown user ${notification.userId}`);
    const targets = Object.entries(recipient.addresses) as [ChannelName, string][];
    // deliver() never rejects, so one broken channel can't stop the others
    return Promise.all(targets.map(([name, address]) => this.deliver(name, address, notification)));
  }

  private async deliver(name: ChannelName, address: string, notification: Notification): Promise<DeliveryResult> {
    const channel = this.channels.get(name);
    if (!channel) return { channel: name, status: "failed", attempts: 0, reason: "channel not configured" };

    for (let attempt = 1; ; attempt++) {
      try {
        await channel.send(address, notification);
        return { channel: name, status: "sent", attempts: attempt };
      } catch (error) {
        const isFinal = error instanceof PermanentDeliveryError || attempt >= this.retryPolicy.maxAttempts;
        if (isFinal) {
          const reason = error instanceof Error ? error.message : String(error);
          return { channel: name, status: "failed", attempts: attempt, reason };
        }
        await this.sleep(this.retryPolicy.delayMs(attempt));
      }
    }
  }
}
