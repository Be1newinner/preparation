import { check, checkRejects, checkThrows } from "../../shared/check.ts";
import { Cart } from "./src/entities/cart.ts";
import { CheckoutService } from "./src/services/checkout-service.ts";
import { Inventory } from "./src/services/inventory.ts";
import { BuyXGetYFree, PercentOff } from "./src/strategies/discount.ts";

let gateway: "ok" | "declined" | "down" = "ok";
const inventory = new Inventory({ pen: 5, book: 1 });
const service = new CheckoutService(inventory, {
  charge: async () => {
    if (gateway === "down") throw new Error("gateway down");
    return gateway === "ok";
  },
});
const cartOf = (sku: string, unitPaise: number, quantity: number) => {
  const cart = new Cart();
  cart.add(sku, unitPaise, quantity);
  return cart;
};

const pens = cartOf("pen", 1000, 2);
pens.add("pen", 1000, 1);
const order = await service.checkout(pens, [new BuyXGetYFree("pen", 2, 1), new PercentOff(10)]);
check("discounts apply in order: 3000 → 2000 → 1800", [order.status, order.totalPaise], ["paid", 1800]);
check("stock is sold", inventory.availableOf("pen"), 2);

gateway = "declined";
check("declined payment", (await service.checkout(cartOf("pen", 1000, 2))).status, "payment-failed");
gateway = "down";
await service.checkout(cartOf("pen", 1000, 2));
check("both failures give the stock back", inventory.availableOf("pen"), 2);
gateway = "ok";

const mixed = cartOf("pen", 1000, 1);
mixed.add("book", 5000, 2);
await checkRejects("one short item fails the whole order", () => service.checkout(mixed), /stock for book/);
check("and reserves nothing", inventory.availableOf("pen"), 2);

const buyers = await Promise.allSettled([1, 2].map(() => service.checkout(cartOf("book", 5000, 1))));
check("two buyers, one book: one wins", buyers.map((b) => b.status), ["fulfilled", "rejected"]);

service.cancel(order);
check("cancelling restocks", inventory.availableOf("pen"), 5);
checkThrows("a cancelled order can't ship", () => order.moveTo("shipped"), /from cancelled to shipped/);
await checkRejects("an empty cart is rejected", () => service.checkout(new Cart()), /empty/);
