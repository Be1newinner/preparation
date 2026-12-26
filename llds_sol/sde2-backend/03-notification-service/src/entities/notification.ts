export type ChannelName = "email" | "sms" | "push";

export interface Notification {
  /** The same id sent twice is delivered once. */
  id: string;
  userId: string;
  title: string;
  body: string;
}

export interface Recipient {
  userId: string;
  /** Only the channels the user has opted in to. */
  addresses: Partial<Record<ChannelName, string>>;
}

export type DeliveryResult =
  | { channel: ChannelName; status: "sent"; attempts: number }
  | { channel: ChannelName; status: "failed"; attempts: number; reason: string };
