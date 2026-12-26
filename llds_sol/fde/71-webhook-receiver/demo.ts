import { check, checkRejects } from "../../shared/check.ts";
import { FakeClock } from "../../shared/clock.ts";
import { InMemoryEventStore } from "./src/repositories/event-store.ts";
import { EventProcessor } from "./src/services/event-processor.ts";
import { sign, SignatureVerifier } from "./src/services/signature-verifier.ts";
import { WebhookReceiver } from "./src/services/webhook-receiver.ts";

const SECRET = "demo-secret";
const clock = new FakeClock(1_000_000);
const store = new InMemoryEventStore();
const receiver = new WebhookReceiver(new SignatureVerifier(SECRET, 60_000, clock), store);
const orders = new Map<string, unknown>();
let handlerCalls = 0;
let isBroken = false;
const processor = new EventProcessor(
  store,
  {
    "order.updated": async (event) => {
      handlerCalls++;
      if (isBroken) throw new Error("database down");
      orders.set(event.objectId, event.payload.status);
    },
  },
  2,
);

function webhook(id: string, version: number, status: string, type = "order.updated") {
  const rawBody = JSON.stringify({ id, type, objectId: "o1", version, payload: { status } });
  const timestampMs = clock.nowMs();
  return { rawBody, timestampMs, signature: sign(SECRET, timestampMs, rawBody) };
}

const shipped = webhook("e2", 2, "shipped");
check("a tampered body is refused", await receiver.receive({ ...shipped, rawBody: shipped.rawBody.replace("shipped", "refunded") }), 401);
check("a bad signature is refused", await receiver.receive({ ...shipped, signature: "x" }), 401);
const notAnEvent = { rawBody: "{}", timestampMs: clock.nowMs(), signature: sign(SECRET, clock.nowMs(), "{}") };
check("a signed but malformed body is a 400", await receiver.receive(notAnEvent), 400);

check("a valid event is accepted before any work is done", [await receiver.receive(shipped), handlerCalls], [200, 0]);
check("a duplicate also gets a 200", await receiver.receive(shipped), 200);
await processor.processPending();
check("but is processed once", [handlerCalls, orders.get("o1")], [1, "shipped"]);

await receiver.receive(webhook("e1", 1, "paid"));
await processor.processPending();
check("a late, older event doesn't undo a newer one", [orders.get("o1"), (await store.find("e1"))?.status], ["shipped", "ignored-stale"]);

isBroken = true;
await receiver.receive(webhook("e3", 3, "delivered"));
await processor.processPending();
check("a failure is retried later", (await store.find("e3"))?.status, "received");
await processor.processPending();
check("then parked as failed, with the reason", [(await store.find("e3"))?.status, (await store.find("e3"))?.lastError], ["failed", "database down"]);
isBroken = false;
await processor.replay("e3");
check("replay works after the fix", orders.get("o1"), "delivered");
await checkRejects("only failed events can be replayed", () => processor.replay("e2"), /hasn't failed/);

await receiver.receive(webhook("e4", 4, "", "order.archived"));
await processor.processPending();
check("an unknown event type isn't an error", (await store.find("e4"))?.status, "processed");
clock.advance(60_001);
check("an old captured request is refused", await receiver.receive(shipped), 401);
