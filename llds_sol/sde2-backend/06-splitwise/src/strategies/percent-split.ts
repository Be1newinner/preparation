import type { Share } from "../entities/expense.ts";
import { addRemainder, type Split } from "./split.ts";

export class PercentSplit implements Split {
  private readonly percents: { userId: string; percent: number }[];

  /** Whole percents only, so the total can be checked exactly. */
  constructor(percents: { userId: string; percent: number }[]) {
    if (percents.some((p) => !Number.isInteger(p.percent) || p.percent < 0)) {
      throw new Error("Percents must be whole numbers, 0 or more");
    }
    const total = percents.reduce((sum, p) => sum + p.percent, 0);
    if (total !== 100) throw new Error(`Percents add up to ${total}, expected 100`);
    this.percents = percents;
  }

  shares(amountPaise: number): Share[] {
    const floored = this.percents.map(({ userId, percent }) => ({
      userId,
      amountPaise: Math.floor((amountPaise * percent) / 100),
    }));
    return addRemainder(floored, amountPaise);
  }
}
