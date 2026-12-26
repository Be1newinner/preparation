# 24 · Cab Booking (Uber / Ola)

## The question
A rider asks for a ride, gets a nearby driver, takes the trip, pays by distance and rates the driver.

## Design
- `Trip` owns its **state machine**: assigned → in progress → completed, or cancelled before the start.
- `Driver` owns status, location and rating.
- `RideService` runs the use cases.
- Two seams: `DriverMatching` and `Fare`. `SurgeFare` wraps any fare (Decorator).

## Invariant
A driver is on at most one active trip, and so is a rider. Picking a driver and marking them busy is one step.

## Complexity
Matching is O(drivers). For a city, index drivers by geohash or grid cell and search only the cells around the pickup.

## Trade-offs to say
- With many servers, claim the driver with a conditional update (`WHERE status = 'available'`), and try the next driver if it fails.
- Real apps **offer** the ride and the driver accepts or times out. That adds a `requested` state before `driver-assigned`.
- Surge is read at the end here. Better for trust: lock the quote when the rider books.

## Now add X
- **Highest-rated driver first:** a new `DriverMatching` class.
- **Bike, sedan, SUV:** a `vehicleType` on the driver and request, one more condition in matching, a fare per type.

## Say it out loud
"Matching and pricing change by city and by experiment, so both are strategies. The trip guards its own transitions, and assigning a driver marks them busy in the same step so they can't be double-booked."
