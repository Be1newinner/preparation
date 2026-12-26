import type { VehicleType } from "../entities/vehicle.ts";

export interface Pricing {
  feePaise(vehicleType: VehicleType, parkedMs: number): number;
}

const HOUR_MS = 60 * 60 * 1000;

/** A started hour is a full hour, and the minimum is one hour. */
export class HourlyPricing implements Pricing {
  private readonly ratePaise: Record<VehicleType, number>;

  constructor(ratePaise: Record<VehicleType, number>) {
    this.ratePaise = ratePaise;
  }

  feePaise(vehicleType: VehicleType, parkedMs: number): number {
    const hours = Math.max(1, Math.ceil(parkedMs / HOUR_MS));
    return hours * this.ratePaise[vehicleType];
  }
}

/** Wraps any pricing, so a cap can be added without touching it. */
export class CappedPricing implements Pricing {
  private readonly inner: Pricing;
  private readonly maxPaise: number;

  constructor(inner: Pricing, maxPaise: number) {
    this.inner = inner;
    this.maxPaise = maxPaise;
  }

  feePaise(vehicleType: VehicleType, parkedMs: number): number {
    return Math.min(this.maxPaise, this.inner.feePaise(vehicleType, parkedMs));
  }
}
