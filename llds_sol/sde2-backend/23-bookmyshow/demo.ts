import { check, checkRejects, checkThrows } from "../../shared/check.ts";
import { FakeClock } from "../../shared/clock.ts";
import { Show } from "./src/entities/show.ts";
import { BookingService } from "./src/services/booking-service.ts";

const HOLD_MS = 5 * 60 * 1000;
const clock = new FakeClock();
const charged: string[] = [];
const refunded: string[] = [];
let duringPayment = () => {};

const service = new BookingService(
  {
    charge: async (reference) => {
      duringPayment();
      charged.push(reference);
    },
    refund: async (reference) => void refunded.push(reference),
  },
  clock,
  HOLD_MS,
);
const show = new Show("S1", 25000, ["A1", "A2", "A3"]);

const asha = service.holdSeats(show, "asha", ["A1", "A2"]);
checkThrows("two users, one seat: the second is refused", () => service.holdSeats(show, "ravi", ["A2", "A3"]), /A2/);
check("a refused hold takes nothing", show.availableSeats(clock.nowMs()), ["A3"]);

const booking = await service.confirm(asha.id);
check("confirm books and charges for each seat", [booking.seatIds, booking.paidPaise], [["A1", "A2"], 50000]);
await checkRejects("confirming twice can't charge twice", () => service.confirm(asha.id), /already used/);
check("charged once", charged.length, 1);

const ravi = service.holdSeats(show, "ravi", ["A3"]);
clock.advance(HOLD_MS);
check("an expired hold frees the seat, no timer needed", show.availableSeats(clock.nowMs()), ["A3"]);
await checkRejects("an expired hold can't be confirmed", () => service.confirm(ravi.id), /expired/);

const meera = service.holdSeats(show, "meera", ["A3"]);
duringPayment = () => {
  clock.advance(HOLD_MS);
  service.holdSeats(show, "kabir", ["A3"]);
};
await checkRejects("expired while paying: refunded", () => service.confirm(meera.id), /refunded/);
check("the refund went out", refunded, [meera.id]);

duringPayment = () => {
  throw new Error("card declined");
};
clock.advance(HOLD_MS);
const zoya = service.holdSeats(show, "zoya", ["A3"]);
await checkRejects("a declined card fails the booking", () => service.confirm(zoya.id), /declined/);
check("and frees the seat at once", show.availableSeats(clock.nowMs()), ["A3"]);
