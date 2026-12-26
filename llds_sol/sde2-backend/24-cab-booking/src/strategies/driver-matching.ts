import type { Driver } from "../entities/driver.ts";
import { distanceKm, type Location } from "../entities/location.ts";

export interface DriverMatching {
  pick(drivers: Iterable<Driver>, pickup: Location): Driver | undefined;
}

export class NearestDriver implements DriverMatching {
  private readonly maxKm: number;

  constructor(maxKm: number) {
    this.maxKm = maxKm;
  }

  pick(drivers: Iterable<Driver>, pickup: Location): Driver | undefined {
    let nearest: Driver | undefined;
    let nearestKm = Infinity;
    for (const driver of drivers) {
      if (driver.status !== "available") continue;
      const km = distanceKm(driver.location, pickup);
      if (km <= this.maxKm && km < nearestKm) {
        nearest = driver;
        nearestKm = km;
      }
    }
    return nearest;
  }
}
