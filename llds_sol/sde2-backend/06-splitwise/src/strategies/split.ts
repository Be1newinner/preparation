import type { Share } from "../entities/expense.ts";

/** Contract: the shares always add up to exactly amountPaise. */
export interface Split {
  shares(amountPaise: number): Share[];
}

/** Gives the leftover paise one by one to the first shares, so nothing is lost. */
export function addRemainder(shares: Share[], amountPaise: number): Share[] {
  const assigned = shares.reduce((sum, s) => sum + s.amountPaise, 0);
  const remainder = amountPaise - assigned;
  return shares.map((s, i) => (i < remainder ? { ...s, amountPaise: s.amountPaise + 1 } : s));
}
