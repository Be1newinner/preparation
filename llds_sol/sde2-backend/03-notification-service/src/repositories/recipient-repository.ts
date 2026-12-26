import type { Recipient } from "../entities/notification.ts";

export interface RecipientRepository {
  findById(userId: string): Promise<Recipient | undefined>;
}

export class InMemoryRecipientRepository implements RecipientRepository {
  private readonly recipients: Map<string, Recipient>;

  constructor(recipients: Recipient[]) {
    this.recipients = new Map(recipients.map((r) => [r.userId, r]));
  }

  async findById(userId: string): Promise<Recipient | undefined> {
    return this.recipients.get(userId);
  }
}
