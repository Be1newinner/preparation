export interface Hold {
  id: string;
  userId: string;
  seatIds: readonly string[];
  expiresAtMs: number;
}

type Seat = { state: "free" } | { state: "held"; hold: Hold } | { state: "booked"; userId: string };

/** Owns every seat of one show, so all seat rules live in one place. */
export class Show {
  readonly id: string;
  readonly pricePaise: number;
  private readonly seats: Map<string, Seat>;

  constructor(id: string, pricePaise: number, seatIds: string[]) {
    this.id = id;
    this.pricePaise = pricePaise;
    this.seats = new Map(seatIds.map((seatId) => [seatId, { state: "free" }]));
  }

  availableSeats(nowMs: number): string[] {
    return [...this.seats.keys()].filter((seatId) => this.isAvailable(seatId, nowMs));
  }

  /** All seats or none. There is no await between the check and the write, so it's atomic in JS. */
  hold(hold: Hold, nowMs: number): void {
    const taken = hold.seatIds.filter((seatId) => !this.isAvailable(seatId, nowMs));
    if (taken.length > 0) throw new Error(`Seats not available: ${taken.join(", ")}`);
    for (const seatId of hold.seatIds) this.seats.set(seatId, { state: "held", hold });
  }

  /** False when the hold has expired or someone else has the seats now. */
  book(hold: Hold, nowMs: number): boolean {
    if (hold.expiresAtMs <= nowMs || !this.owns(hold)) return false;
    for (const seatId of hold.seatIds) this.seats.set(seatId, { state: "booked", userId: hold.userId });
    return true;
  }

  release(hold: Hold): void {
    if (!this.owns(hold)) return;
    for (const seatId of hold.seatIds) this.seats.set(seatId, { state: "free" });
  }

  private isAvailable(seatId: string, nowMs: number): boolean {
    const seat = this.seats.get(seatId);
    if (!seat) return false;
    return seat.state === "free" || (seat.state === "held" && seat.hold.expiresAtMs <= nowMs);
  }

  private owns(hold: Hold): boolean {
    return hold.seatIds.every((seatId) => {
      const seat = this.seats.get(seatId);
      return seat?.state === "held" && seat.hold.id === hold.id;
    });
  }
}
