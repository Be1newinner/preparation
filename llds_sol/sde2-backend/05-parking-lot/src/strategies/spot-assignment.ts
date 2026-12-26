import { SIZE_RANK, type ParkingSpot } from "../entities/parking-spot.ts";
import type { Vehicle } from "../entities/vehicle.ts";

export interface SpotAssignment {
  pick(spots: readonly ParkingSpot[], vehicle: Vehicle): ParkingSpot | undefined;
}

/** Smallest spot that fits, so a bike doesn't take a truck spot; then the lowest floor. */
export class BestFitAssignment implements SpotAssignment {
  pick(spots: readonly ParkingSpot[], vehicle: Vehicle): ParkingSpot | undefined {
    let best: ParkingSpot | undefined;
    for (const spot of spots) {
      if (spot.canFit(vehicle) && (!best || this.isBetter(spot, best))) best = spot;
    }
    return best;
  }

  private isBetter(a: ParkingSpot, b: ParkingSpot): boolean {
    const sizeGap = SIZE_RANK[a.size] - SIZE_RANK[b.size];
    return sizeGap !== 0 ? sizeGap < 0 : a.floor < b.floor;
  }
}
