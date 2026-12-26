# 23 · BookMyShow (Seat Booking)

## The question
Show the seat map, hold the chosen seats for 5 minutes while the user pays, then book them. Two users must never get the same seat.

## Design
- `Show` owns its seats. A seat is `free`, `held` or `booked` (a union, so a booked seat can't also have a hold).
- `Hold`: who, which seats, until when.
- `BookingService`: hold → pay → book, with refund and release.
- Holds expire **on read**: an expired hold counts as free. No timers.

## Invariant
A seat belongs to at most one live hold or booking. Holding is all or nothing.

## The hard part: the race
1. **Two users pick one seat.** Check and write happen with no `await` between them, so in one JS process it's atomic.
2. **The hold expires while paying.** After the charge, check ownership again. If it's lost, refund.
3. **Double click on Pay.** The hold is claimed before the first `await`.

## With a real database
Many servers means JS atomicity isn't enough. Use one conditional update and check that the row count equals the number of seats, in a transaction:
`UPDATE seats SET hold_id = $1, held_until = $2 WHERE show_id = $3 AND id = ANY($4) AND booked_by IS NULL AND (held_until IS NULL OR held_until <= now())`

## Trade-offs to say
- Hold time: longer is kinder to the payer but blocks seats for others. Some products extend it when payment starts.
- After a declined card the user must pick seats again. Keeping the hold until it expires is friendlier.

## Now add X
- **Seat classes:** a price per seat instead of per show.
- **Waitlist:** publish an event when seats are released.

## Say it out loud
"The core risk is double booking, so one object owns the seats and holding is a single atomic check and write. Payment is slow, so I check the hold again after it and refund if it was lost."
