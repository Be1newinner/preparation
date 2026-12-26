import { check, checkThrows } from "../../shared/check.ts";
import { FakeClock } from "../../shared/clock.ts";
import { ParkingSpot } from "./src/entities/parking-spot.ts";
import { ParkingLot } from "./src/services/parking-lot.ts";
import { CappedPricing, HourlyPricing } from "./src/strategies/pricing.ts";
import { BestFitAssignment } from "./src/strategies/spot-assignment.ts";

const HOUR_MS = 60 * 60 * 1000;
const clock = new FakeClock();
const pricing = new CappedPricing(new HourlyPricing({ bike: 1000, car: 4000, truck: 8000 }), 20000);
const lot = new ParkingLot(
  [new ParkingSpot("1-T", 1, "truck"), new ParkingSpot("2-C", 2, "car"), new ParkingSpot("1-C", 1, "car")],
  new BestFitAssignment(),
  pricing,
  clock,
);

const car = lot.park({ plate: "DL1", type: "car" });
check("picks the smallest fitting spot on the lowest floor", car.spot.id, "1-C");
const bike = lot.park({ plate: "DL2", type: "bike" });
check("a bike uses a car spot before a truck spot", bike.spot.id, "2-C");
checkThrows("the same plate can't park twice", () => lot.park({ plate: "DL1", type: "car" }), /already parked/);
lot.park({ plate: "DL3", type: "truck" });
checkThrows("a full lot refuses", () => lot.park({ plate: "DL4", type: "bike" }), /No free spot/);

clock.advance(HOUR_MS + 1);
check("a started hour is charged in full", lot.exit(car.id).feePaise, 8000);
check("exit frees the spot", lot.freeSpots(), 1);
checkThrows("a ticket works once", () => lot.exit(car.id), /already used/);
clock.advance(100 * HOUR_MS);
check("the fee is capped", lot.exit(bike.id).feePaise, 20000);
