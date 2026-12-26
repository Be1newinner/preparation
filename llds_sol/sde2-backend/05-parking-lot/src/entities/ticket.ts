import type { ParkingSpot } from "./parking-spot.ts";
import type { Vehicle } from "./vehicle.ts";

export interface Ticket {
  id: string;
  vehicle: Vehicle;
  spot: ParkingSpot;
  enteredAtMs: number;
}

export interface Receipt {
  ticketId: string;
  parkedMs: number;
  feePaise: number;
}
