import { check, checkThrows } from "../../shared/check.ts";
import { Driver } from "./src/entities/driver.ts";
import { RideService } from "./src/services/ride-service.ts";
import { NearestDriver } from "./src/strategies/driver-matching.ts";
import { DistanceFare, SurgeFare } from "./src/strategies/fare.ts";

const at = (xKm: number, yKm: number) => ({ xKm, yKm });
let surge = 1;
const near = new Driver("near", at(1, 0));
const far = new Driver("far", at(4, 0));
const service = new RideService(new NearestDriver(5), new SurgeFare(new DistanceFare(5000, 1000), () => surge));
service.addDriver(far);
service.addDriver(near);

const trip = service.requestRide("asha", at(0, 0), at(3, 4));
check("matches the nearest driver", trip.driver.id, "near");
checkThrows("a rider has one active trip", () => service.requestRide("asha", at(0, 0), at(1, 1)), /active trip/);
const second = service.requestRide("ravi", at(0, 0), at(1, 1));
check("a busy driver is skipped", second.driver.id, "far");
checkThrows("no driver left", () => service.requestRide("meera", at(0, 0), at(1, 1)), /No driver/);
checkThrows("can't complete before starting", () => service.complete(trip.id), /driver-assigned to completed/);

surge = 1.5;
service.start(trip.id);
checkThrows("can't cancel once started", () => service.cancel(trip.id), /in-progress to cancelled/);
check("5 km at 1.5x surge", service.complete(trip.id).farePaise, 15000);
check("the driver is free at the drop point", [near.status, near.location], ["available", at(3, 4)]);

service.cancel(second.id);
check("cancelling frees the driver", far.status, "available");
service.rateDriver(trip.id, 4);
check("rating is recorded", [near.rating, far.rating], [4, null]);
checkThrows("a trip is rated once", () => service.rateDriver(trip.id, 1), /already rated/);
checkThrows("drivers out of range aren't matched", () => service.requestRide("meera", at(50, 50), at(1, 1)), /No driver/);
