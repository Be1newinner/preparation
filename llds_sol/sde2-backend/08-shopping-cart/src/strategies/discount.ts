import type { CartLine } from "../entities/cart.ts";

export interface Discount {
  amountOffPaise(lines: readonly CartLine[], remainingPaise: number): number;
}

export class PercentOff implements Discount {
  private readonly percent: number;

  constructor(percent: number) {
    if (percent <= 0 || percent > 100) throw new RangeError("percent must be above 0 and at most 100");
    this.percent = percent;
  }

  amountOffPaise(_lines: readonly CartLine[], remainingPaise: number): number {
    return Math.floor((remainingPaise * this.percent) / 100);
  }
}

export class BuyXGetYFree implements Discount {
  private readonly sku: string;
  private readonly buy: number;
  private readonly free: number;

  constructor(sku: string, buy: number, free: number) {
    this.sku = sku;
    this.buy = buy;
    this.free = free;
  }

  amountOffPaise(lines: readonly CartLine[]): number {
    const line = lines.find((l) => l.sku === this.sku);
    if (!line) return 0;
    return Math.floor(line.quantity / (this.buy + this.free)) * this.free * line.unitPaise;
  }
}

/** Applies discounts in order, each on what is left. The total never goes below 0. */
export function applyDiscounts(lines: readonly CartLine[], subtotalPaise: number, discounts: readonly Discount[]): number {
  return discounts.reduce(
    (remaining, discount) => Math.max(0, remaining - discount.amountOffPaise(lines, remaining)),
    subtotalPaise,
  );
}
