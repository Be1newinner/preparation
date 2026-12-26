import type { Driver } from "../entities/driver.ts";
import { distanceKm, type Location } from "../entities/location.ts";
import { Trip } from "../entities/trip.ts";
import type { DriverMatching } from "../strategies/driver-matching.ts";
import type { Fare } from "../strategies/fare.ts";

export class RideService {
  private readonly drivers = new Map<string, Driver>();
  private readonly trips = new Map<string, Trip>();
  private readonly activeTripByRider = new Map<string, Trip>();
  private readonly matching: DriverMatching;
  private readonly fare: Fare;

  constructor(matching: DriverMatching, fare: Fare) {
    this.matching = matching;
    this.fare = fare;
  }

  addDriver(driver: Driver): void {
    this.drivers.set(driver.id, driver);
  }

  requestRide(riderId: string, pickup: Location, drop: Location): Trip {
    if (this.activeTripByRider.has(riderId)) throw new Error(`${riderId} already has an active trip`);
    const driver = this.matching.pick(this.drivers.values(), pickup);
    if (!driver) throw new Error("No driver nearby");

    driver.status = "on-trip"; // same step as the pick, so two riders can't get one driver
    const trip = new Trip(`R${this.trips.size + 1}`, riderId, driver, pickup, drop);
    this.trips.set(trip.id, trip);
    this.activeTripByRider.set(riderId, trip);
    return trip;
  }

  start(tripId: string): void {
    this.find(tripId).moveTo("in-progress");
  }

  complete(tripId: string): Trip {
    const trip = this.find(tripId);
    trip.moveTo("completed");
    trip.farePaise = this.fare.farePaise(distanceKm(trip.pickup, trip.drop));
    trip.driver.location = trip.drop;
    this.finish(trip);
    return trip;
  }

  cancel(tripId: string): void {
    const trip = this.find(tripId);
    trip.moveTo("cancelled");
    this.finish(trip);
  }

  rateDriver(tripId: string, stars: number): void {
    const trip = this.find(tripId);
    if (trip.status !== "completed") throw new Error("Only a completed trip can be rated");
    if (trip.isRated) throw new Error("This trip is already rated");
    trip.driver.addRating(stars);
    trip.isRated = true;
  }

  private finish(trip: Trip): void {
    trip.driver.status = "available";
    this.activeTripByRider.delete(trip.riderId);
  }

  private find(tripId: string): Trip {
    const trip = this.trips.get(tripId);
    if (!trip) throw new Error(`Unknown trip ${tripId}`);
    return trip;
  }
}
