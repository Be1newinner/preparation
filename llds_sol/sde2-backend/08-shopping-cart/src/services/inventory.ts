import type { CartLine } from "../entities/cart.ts";

/** available = can still be sold. Reserved stock belongs to one order until it's confirmed or released. */
export class Inventory {
  private readonly available: Map<string, number>;
  private readonly reservations = new Map<string, readonly CartLine[]>();

  constructor(stock: Record<string, number>) {
    this.available = new Map(Object.entries(stock));
  }

  availableOf(sku: string): number {
    return this.available.get(sku) ?? 0;
  }

  /** All lines or none: check everything before changing anything. */
  reserve(orderId: string, lines: readonly CartLine[]): void {
    const short = lines.find((line) => this.availableOf(line.sku) < line.quantity);
    if (short) throw new Error(`Not enough stock for ${short.sku}`);
    for (const line of lines) this.available.set(line.sku, this.availableOf(line.sku) - line.quantity);
    this.reservations.set(orderId, lines);
  }

  confirm(orderId: string): void {
    this.reservations.delete(orderId);
  }

  /** Safe to call twice: the second call finds nothing to give back. */
  release(orderId: string): void {
    for (const line of this.reservations.get(orderId) ?? []) this.restock(line);
    this.reservations.delete(orderId);
  }

  restock(line: CartLine): void {
    this.available.set(line.sku, this.availableOf(line.sku) + line.quantity);
  }
}
