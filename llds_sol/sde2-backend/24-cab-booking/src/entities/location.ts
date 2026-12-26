export interface Location {
  xKm: number;
  yKm: number;
}

/** Straight line on a flat map. Swap for a maps API or haversine in production. */
export const distanceKm = (a: Location, b: Location): number => Math.hypot(a.xKm - b.xKm, a.yKm - b.yKm);
