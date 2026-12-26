import type { Notification } from "../entities/notification.ts";
import { PermanentDeliveryError, type Channel } from "./channel.ts";

export type EmailTransport = (to: string, subject: string, text: string) => Promise<void>;

export class EmailChannel implements Channel {
  readonly name = "email";
  private readonly transport: EmailTransport;

  constructor(transport: EmailTransport) {
    this.transport = transport;
  }

  async send(address: string, notification: Notification): Promise<void> {
    if (!address.includes("@")) throw new PermanentDeliveryError(`invalid email address`);
    await this.transport(address, notification.title, notification.body);
  }
}
