# 71 · Webhook Receiver

## The question
A vendor sends events to our endpoint. Events can be fake, repeated, late or out of order, and our handler can fail. Process each one correctly.

## Design
**Receive fast, work later.**
- `WebhookReceiver`: verify → save → answer 200. No business logic.
- `EventStore`: every event with its status. The unique id removes duplicates.
- `EventProcessor`: runs handlers, retries, parks failures, replays.
- Handlers by event type: **the seam**.

## What can go wrong
| Problem | Answer |
|---|---|
| Fake request | HMAC over the raw body, compared in constant time |
| Captured request sent again | the timestamp is signed and must be recent |
| Sent twice | insert only if the id is new; still answer 200 |
| Older event arrives last | compare versions per object, ignore the stale one |
| Handler fails | retry, then `failed` + replay |
| Slow handler makes the vendor time out | work happens after the answer |

## Trade-offs to say
- We get at-least-once, so handlers must be safe to repeat. Save the applied version **in the same transaction** as the change.
- `appliedVersions` is in memory here. In production it's a column on the object.
- No version from the vendor? Treat the event as a hint and fetch the current object from their API.
- Verify the **raw** body. JSON middleware that parses first is a very common integration bug.

## In Python
Code in `python/`. Run it with `python3 fde/71-webhook-receiver/python/demo.py`.

- `hmac.compare_digest` compares in constant time. Pass bytes: it raises on non-ASCII text.
- `True` is an `int` in Python, so check for `bool` when you validate numbers.
- `match` checks the shape and pulls out the fields in one step.
- In FastAPI, read `await request.body()` for the signature, not the parsed model.

## Now add X
- **A second vendor:** a verifier and parser per vendor, same store and processor.
- **Many workers:** claim rows with `FOR UPDATE SKIP LOCKED`, and keep one object's events on one worker.

## Say it out loud
"I verify the signature on the raw bytes, save the event under its unique id and answer 200 straight away. A worker does the real work, skips stale versions, and parks failures so support can replay them."
