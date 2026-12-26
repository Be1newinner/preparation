import type { Location } from "./location.ts";

export type DriverStatus = "offline" | "available" | "on-trip";

export class Driver {
  readonly id: string;
  location: Location;
  status: DriverStatus = "available";
  private ratingTotal = 0;
  private ratingCount = 0;

  constructor(id: string, location: Location) {
    this.id = id;
    this.location = location;
  }

  /** Null until the first rating. */
  get rating(): number | null {
    return this.ratingCount === 0 ? null : this.ratingTotal / this.ratingCount;
  }

  addRating(stars: number): void {
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new RangeError("Rating must be 1 to 5");
    this.ratingTotal += stars;
    this.ratingCount++;
  }
}
