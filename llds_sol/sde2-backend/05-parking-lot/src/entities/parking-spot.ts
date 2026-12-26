import type { Vehicle, VehicleType } from "./vehicle.ts";

/** Larger rank = larger spot. A vehicle fits any spot of its size or bigger. */
export const SIZE_RANK: Record<VehicleType, number> = { bike: 1, car: 2, truck: 3 };

export class ParkingSpot {
  readonly id: string;
  readonly floor: number;
  readonly size: VehicleType;
  private vehicle: Vehicle | null = null;

  constructor(id: string, floor: number, size: VehicleType) {
    this.id = id;
    this.floor = floor;
    this.size = size;
  }

  get isFree(): boolean {
    return this.vehicle === null;
  }

  canFit(vehicle: Vehicle): boolean {
    return this.isFree && SIZE_RANK[vehicle.type] <= SIZE_RANK[this.size];
  }

  occupy(vehicle: Vehicle): void {
    if (!this.canFit(vehicle)) throw new Error(`Spot ${this.id} can't take ${vehicle.plate}`);
    this.vehicle = vehicle;
  }

  release(): void {
    this.vehicle = null;
  }
}
