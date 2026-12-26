import type { Notification } from "../entities/notification.ts";
import type { Channel } from "./channel.ts";

const MAX_SMS_LENGTH = 160;

export type SmsTransport = (to: string, text: string) => Promise<void>;

export class SmsChannel implements Channel {
  readonly name = "sms";
  private readonly transport: SmsTransport;

  constructor(transport: SmsTransport) {
    this.transport = transport;
  }

  async send(address: string, notification: Notification): Promise<void> {
    const text = `${notification.title}: ${notification.body}`;
    await this.transport(address, text.slice(0, MAX_SMS_LENGTH));
  }
}
