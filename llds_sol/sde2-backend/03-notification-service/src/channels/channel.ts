import type { ChannelName, Notification } from "../entities/notification.ts";

/** The seam: WhatsApp or Slack is one new class. */
export interface Channel {
  readonly name: ChannelName;
  send(address: string, notification: Notification): Promise<void>;
}

/** Retrying can't help: bad address, blocked number. */
export class PermanentDeliveryError extends Error {}
