import type { Clock } from "../../../../shared/clock.ts";
import type { ParkingSpot } from "../entities/parking-spot.ts";
import type { Receipt, Ticket } from "../entities/ticket.ts";
import type { Vehicle } from "../entities/vehicle.ts";
import type { Pricing } from "../strategies/pricing.ts";
import type { SpotAssignment } from "../strategies/spot-assignment.ts";

export class ParkingLot {
  private readonly activeTickets = new Map<string, Ticket>();
  private readonly parkedPlates = new Set<string>();
  private nextTicketNumber = 1;
  private readonly spots: readonly ParkingSpot[];
  private readonly assignment: SpotAssignment;
  private readonly pricing: Pricing;
  private readonly clock: Clock;

  constructor(spots: ParkingSpot[], assignment: SpotAssignment, pricing: Pricing, clock: Clock) {
    this.spots = spots;
    this.assignment = assignment;
    this.pricing = pricing;
    this.clock = clock;
  }

  park(vehicle: Vehicle): Ticket {
    if (this.parkedPlates.has(vehicle.plate)) throw new Error(`${vehicle.plate} is already parked`);
    const spot = this.assignment.pick(this.spots, vehicle);
    if (!spot) throw new Error(`No free spot for a ${vehicle.type}`);

    spot.occupy(vehicle);
    const ticket: Ticket = { id: `T${this.nextTicketNumber++}`, vehicle, spot, enteredAtMs: this.clock.nowMs() };
    this.activeTickets.set(ticket.id, ticket);
    this.parkedPlates.add(vehicle.plate);
    return ticket;
  }

  exit(ticketId: string): Receipt {
    const ticket = this.activeTickets.get(ticketId);
    if (!ticket) throw new Error(`Ticket ${ticketId} is unknown or already used`);

    const parkedMs = this.clock.nowMs() - ticket.enteredAtMs;
    const feePaise = this.pricing.feePaise(ticket.vehicle.type, parkedMs);
    ticket.spot.release();
    this.activeTickets.delete(ticketId);
    this.parkedPlates.delete(ticket.vehicle.plate);
    return { ticketId, parkedMs, feePaise };
  }

  freeSpots(): number {
    return this.spots.filter((spot) => spot.isFree).length;
  }
}
