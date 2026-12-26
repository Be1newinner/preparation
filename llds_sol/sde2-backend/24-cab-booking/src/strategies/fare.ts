export interface Fare {
  farePaise(km: number): number;
}

export class DistanceFare implements Fare {
  private readonly basePaise: number;
  private readonly perKmPaise: number;

  constructor(basePaise: number, perKmPaise: number) {
    this.basePaise = basePaise;
    this.perKmPaise = perKmPaise;
  }

  farePaise(km: number): number {
    return Math.round(this.basePaise + this.perKmPaise * km);
  }
}

/** Wraps any fare. The multiplier is read per trip because demand changes. */
export class SurgeFare implements Fare {
  private readonly inner: Fare;
  private readonly multiplier: () => number;

  constructor(inner: Fare, multiplier: () => number) {
    this.inner = inner;
    this.multiplier = multiplier;
  }

  farePaise(km: number): number {
    return Math.round(this.inner.farePaise(km) * this.multiplier());
  }
}
