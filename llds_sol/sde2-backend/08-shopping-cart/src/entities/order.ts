import type { CartLine } from "./cart.ts";

export type OrderStatus = "pending" | "paid" | "payment-failed" | "shipped" | "cancelled";

const NEXT_STATUSES: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["paid", "payment-failed"],
  paid: ["shipped", "cancelled"],
  "payment-failed": [],
  shipped: [],
  cancelled: [],
};

export class Order {
  readonly id: string;
  readonly lines: readonly CartLine[];
  readonly totalPaise: number;
  private currentStatus: OrderStatus = "pending";

  constructor(id: string, lines: CartLine[], totalPaise: number) {
    this.id = id;
    this.lines = lines;
    this.totalPaise = totalPaise;
  }

  get status(): OrderStatus {
    return this.currentStatus;
  }

  /** The only way to change status, so an illegal move can't happen anywhere. */
  moveTo(next: OrderStatus): void {
    if (!NEXT_STATUSES[this.currentStatus].includes(next)) {
      throw new Error(`Order ${this.id} can't go from ${this.currentStatus} to ${next}`);
    }
    this.currentStatus = next;
  }
}
