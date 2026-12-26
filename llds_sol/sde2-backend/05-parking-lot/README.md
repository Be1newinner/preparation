# 05 · Parking Lot

## The question
A multi-floor lot with spots of different sizes. A vehicle enters and gets a ticket, then pays on exit by time parked. Pricing will change.

## Design
- `ParkingSpot` owns whether it's free and what fits. Nobody else changes that.
- `Ticket` is the record of one stay.
- `ParkingLot` runs the two use cases: `park` and `exit`.
- Two seams: `SpotAssignment` (which spot) and `Pricing` (how much). `CappedPricing` wraps any other pricing (Decorator).

## Invariant
Each active ticket has exactly one occupied spot, and a plate has at most one active ticket. `exit` works out the fee before it changes anything.

## Complexity
`park` is O(spots). For a huge lot, keep free spots in a heap per size: O(log n).

## Trade-offs to say
- Money is in integer paise, so there are no float errors.
- One JavaScript process can't double-assign, because `park` has no `await`. With a database, claim the spot with a conditional update (`WHERE vehicle_id IS NULL`).
- `exit` assumes payment succeeds. Real payment adds a `paid` step before the gate opens.

## Now add X
- **EV charging spots:** a `features` set on the spot and vehicle, checked in `canFit`.
- **Weekend rates:** a new `Pricing` class; pass entry time instead of only the duration.

## Say it out loud
"The nouns give me spot, ticket and vehicle. The two things most likely to change are how we pick a spot and how we price, so those are strategies."
