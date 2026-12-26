import type { Share } from "../entities/expense.ts";
import { addRemainder, type Split } from "./split.ts";

export class EqualSplit implements Split {
  private readonly userIds: string[];

  constructor(userIds: string[]) {
    if (userIds.length === 0) throw new Error("Split needs at least one person");
    this.userIds = userIds;
  }

  shares(amountPaise: number): Share[] {
    const each = Math.floor(amountPaise / this.userIds.length);
    return addRemainder(this.userIds.map((userId) => ({ userId, amountPaise: each })), amountPaise);
  }
}
