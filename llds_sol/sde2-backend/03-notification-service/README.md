# 03 · Notification Service

## The question
Send a notification over email, SMS and push. Respect what the user opted in to, retry failures, and make it easy to add a channel.

## Design
- `Channel` (interface): one class per channel. **This is the seam.**
- `NotificationService`: finds the recipient, sends to every opted-in channel, retries.
- `RetryPolicy`: how many attempts and how long to wait. Swappable.
- `RecipientRepository`: storage behind an interface.
- The transports (SMTP, SMS gateway) and `sleep` are injected, so tests are instant.

## Rules it guarantees
- One channel failing never blocks another.
- The same notification id is delivered once, even for two calls at the same moment.
- `PermanentDeliveryError` (bad address) isn't retried; everything else is.

## Trade-offs to say
- Delivery runs inside the call. In production, `notify` puts a job on a queue per channel and workers do the sending, so a slow SMS vendor can't slow the API.
- A timeout is ambiguous: the vendor may have sent it. Retrying gives at-least-once, so pass the notification id to the vendor as an idempotency key.
- The dedupe map grows forever here. Use a store with a TTL.

## Now add X
- **WhatsApp:** one class + one name in `ChannelName`.
- **Quiet hours or priority:** a `DeliveryRule` checked before `deliver`.

## Say it out loud
"Channels change most often, so each one is a strategy behind a small interface. The service owns the rules they share: opt-in, retry, dedupe and failure isolation."
