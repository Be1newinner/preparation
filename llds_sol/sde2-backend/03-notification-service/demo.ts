import { check, checkRejects } from "../../shared/check.ts";
import { EmailChannel } from "./src/channels/email-channel.ts";
import { SmsChannel } from "./src/channels/sms-channel.ts";
import { InMemoryRecipientRepository } from "./src/repositories/recipient-repository.ts";
import { NotificationService } from "./src/services/notification-service.ts";
import { exponentialBackoff } from "./src/services/retry-policy.ts";

const emails: string[] = [];
const waitsMs: number[] = [];
let smsFailuresLeft = 2;

const service = new NotificationService(
  [
    new EmailChannel(async (to) => void emails.push(to)),
    new SmsChannel(async () => {
      if (smsFailuresLeft-- > 0) throw new Error("gateway timeout");
    }),
  ],
  new InMemoryRecipientRepository([
    { userId: "asha", addresses: { email: "asha@example.com", sms: "+911" } },
    { userId: "ravi", addresses: { email: "not-an-email", push: "device-1" } },
    { userId: "quiet", addresses: {} },
  ]),
  exponentialBackoff(3, 100),
  async (ms) => void waitsMs.push(ms),
);
const message = (id: string, userId: string) => ({ id, userId, title: "Order", body: "Shipped" });

check("sends on every opted-in channel, retrying the flaky one", await service.notify(message("n1", "asha")), [
  { channel: "email", status: "sent", attempts: 1 },
  { channel: "sms", status: "sent", attempts: 3 },
]);
check("waits grow between retries", waitsMs, [100, 200]);

await Promise.all([service.notify(message("n1", "asha")), service.notify(message("n1", "asha"))]);
check("the same id is delivered once", emails, ["asha@example.com"]);

check("permanent errors aren't retried; a missing channel is reported", await service.notify(message("n2", "ravi")), [
  { channel: "email", status: "failed", attempts: 1, reason: "invalid email address" },
  { channel: "push", status: "failed", attempts: 0, reason: "channel not configured" },
]);

smsFailuresLeft = 99;
const results = await service.notify(message("n3", "asha"));
check("one channel failing doesn't stop the others", results.map((r) => r.status), ["sent", "failed"]);
check("a user with no channels gets nothing", await service.notify(message("n4", "quiet")), []);
await checkRejects("an unknown user is an error", () => service.notify(message("n5", "ghost")), /Unknown user/);
