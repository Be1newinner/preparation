export interface CartLine {
  sku: string;
  unitPaise: number;
  quantity: number;
}

export class Cart {
  private readonly linesBySku = new Map<string, CartLine>();

  add(sku: string, unitPaise: number, quantity: number): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    const inCart = this.linesBySku.get(sku)?.quantity ?? 0;
    this.linesBySku.set(sku, { sku, unitPaise, quantity: inCart + quantity });
  }

  remove(sku: string): void {
    this.linesBySku.delete(sku);
  }

  /** Copies, so an order keeps its lines when the cart changes later. */
  lines(): CartLine[] {
    return [...this.linesBySku.values()].map((line) => ({ ...line }));
  }

  subtotalPaise(): number {
    return this.lines().reduce((sum, line) => sum + line.unitPaise * line.quantity, 0);
  }
}
