# 08 · Shopping Cart + Checkout

## The question
Add items to a cart, apply discounts, hold stock while the user pays, then create an order.

## Design
- `Cart` owns lines and the subtotal. It knows nothing about stock or payment.
- `Order` owns its **state machine**: one table of allowed moves, one method to change status.
- `Inventory`: `reserve` → `confirm` or `release`.
- `Discount` (strategy): composable, applied in order.
- `CheckoutService` runs the flow: reserve → charge → confirm, or release on failure.

## Invariant
Stock is always in one place: available, reserved for one order, or sold. Reserving is all or nothing.

## Trade-offs to say
- **Reserve before charging.** Charging first can take money for something that's sold out.
- A gateway timeout is treated as failed here, but the charge may have gone through. In production: send the order id as an idempotency key, keep the order `pending`, and settle it by webhook or a status check.
- If the server dies after reserving, the stock is stuck. Give reservations an expiry (see BookMyShow).
- `cancel` doesn't refund: add `refund` to `PaymentGateway`.

## Now add X
- **New coupon type:** one new `Discount` class.
- **Returns:** add `delivered` and `returned` to the status table.

## Say it out loud
"Checkout is three steps that can fail, so I reserve stock first, charge, then confirm or release. Order status only changes through one method that checks a transition table."
