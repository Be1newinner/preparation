import type { Share } from "../entities/expense.ts";
import type { Split } from "./split.ts";

export class ExactSplit implements Split {
  private readonly exactShares: Share[];

  constructor(exactShares: Share[]) {
    this.exactShares = exactShares;
  }

  shares(amountPaise: number): Share[] {
    const total = this.exactShares.reduce((sum, s) => sum + s.amountPaise, 0);
    if (total !== amountPaise) throw new Error(`Shares add up to ${total}, expected ${amountPaise}`);
    return this.exactShares;
  }
}
