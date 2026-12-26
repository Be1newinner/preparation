import type { Clock } from "../../../../shared/clock.ts";
import type { Hold, Show } from "../entities/show.ts";
import type { PaymentGateway } from "./payment-gateway.ts";

export interface Booking {
  id: string;
  userId: string;
  seatIds: readonly string[];
  paidPaise: number;
}

interface ActiveHold {
  show: Show;
  hold: Hold;
}

export class BookingService {
  private readonly activeHolds = new Map<string, ActiveHold>();
  private nextHoldNumber = 1;
  private readonly payments: PaymentGateway;
  private readonly clock: Clock;
  private readonly holdMs: number;

  constructor(payments: PaymentGateway, clock: Clock, holdMs: number) {
    this.payments = payments;
    this.clock = clock;
    this.holdMs = holdMs;
  }

  holdSeats(show: Show, userId: string, seatIds: string[]): Hold {
    if (seatIds.length === 0) throw new Error("Pick at least one seat");
    if (new Set(seatIds).size !== seatIds.length) throw new Error("The same seat was picked twice");
    const nowMs = this.clock.nowMs();
    const hold: Hold = { id: `H${this.nextHoldNumber++}`, userId, seatIds, expiresAtMs: nowMs + this.holdMs };
    show.hold(hold, nowMs);
    this.activeHolds.set(hold.id, { show, hold });
    return hold;
  }

  async confirm(holdId: string): Promise<Booking> {
    const active = this.activeHolds.get(holdId);
    if (!active) throw new Error(`Hold ${holdId} is unknown or already used`);
    this.activeHolds.delete(holdId); // claimed here, so a double click can't charge twice

    const { show, hold } = active;
    if (hold.expiresAtMs <= this.clock.nowMs()) throw new Error("Hold expired");
    const paidPaise = show.pricePaise * hold.seatIds.length;
    try {
      await this.payments.charge(hold.id, paidPaise);
    } catch (error) {
      show.release(hold);
      throw error;
    }
    // Payment took time: the hold may have expired while the user was paying
    if (!show.book(hold, this.clock.nowMs())) {
      await this.payments.refund(hold.id);
      throw new Error("Hold expired during payment, refunded");
    }
    return { id: hold.id, userId: hold.userId, seatIds: hold.seatIds, paidPaise };
  }
}
