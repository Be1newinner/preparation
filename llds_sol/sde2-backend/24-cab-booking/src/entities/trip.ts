import type { Driver } from "./driver.ts";
import type { Location } from "./location.ts";

export type TripStatus = "driver-assigned" | "in-progress" | "completed" | "cancelled";

const NEXT_STATUSES: Record<TripStatus, readonly TripStatus[]> = {
  "driver-assigned": ["in-progress", "cancelled"],
  "in-progress": ["completed"],
  completed: [],
  cancelled: [],
};

export class Trip {
  readonly id: string;
  readonly riderId: string;
  readonly driver: Driver;
  readonly pickup: Location;
  readonly drop: Location;
  farePaise: number | null = null;
  isRated = false;
  private currentStatus: TripStatus = "driver-assigned";

  constructor(id: string, riderId: string, driver: Driver, pickup: Location, drop: Location) {
    this.id = id;
    this.riderId = riderId;
    this.driver = driver;
    this.pickup = pickup;
    this.drop = drop;
  }

  get status(): TripStatus {
    return this.currentStatus;
  }

  get isActive(): boolean {
    return NEXT_STATUSES[this.currentStatus].length > 0;
  }

  moveTo(next: TripStatus): void {
    if (!NEXT_STATUSES[this.currentStatus].includes(next)) {
      throw new Error(`Trip ${this.id} can't go from ${this.currentStatus} to ${next}`);
    }
    this.currentStatus = next;
  }
}
