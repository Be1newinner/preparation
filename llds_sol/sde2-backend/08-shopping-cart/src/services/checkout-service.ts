import type { Cart } from "../entities/cart.ts";
import { Order } from "../entities/order.ts";
import { applyDiscounts, type Discount } from "../strategies/discount.ts";
import type { Inventory } from "./inventory.ts";
import type { PaymentGateway } from "./payment-gateway.ts";

export class CheckoutService {
  private nextOrderNumber = 1;
  private readonly inventory: Inventory;
  private readonly payments: PaymentGateway;

  constructor(inventory: Inventory, payments: PaymentGateway) {
    this.inventory = inventory;
    this.payments = payments;
  }

  /** Reserve → charge → confirm. If the charge fails, the stock goes back. */
  async checkout(cart: Cart, discounts: readonly Discount[] = []): Promise<Order> {
    const lines = cart.lines();
    if (lines.length === 0) throw new Error("Cart is empty");

    const totalPaise = applyDiscounts(lines, cart.subtotalPaise(), discounts);
    const order = new Order(`O${this.nextOrderNumber++}`, lines, totalPaise);
    this.inventory.reserve(order.id, lines);

    if (await this.isCharged(order)) {
      this.inventory.confirm(order.id);
      order.moveTo("paid");
    } else {
      this.inventory.release(order.id);
      order.moveTo("payment-failed");
    }
    return order;
  }

  cancel(order: Order): void {
    order.moveTo("cancelled"); // throws first if it has shipped, so stock isn't touched
    for (const line of order.lines) this.inventory.restock(line);
  }

  private async isCharged(order: Order): Promise<boolean> {
    if (order.totalPaise === 0) return true;
    try {
      return await this.payments.charge(order.id, order.totalPaise);
    } catch {
      return false;
    }
  }
}
