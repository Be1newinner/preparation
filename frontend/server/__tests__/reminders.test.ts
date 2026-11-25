import { beforeEach, describe, expect, it, vi } from "vitest";

// in-memory stand-in for the two tables and AppState the reminder stack reads
const db = vi.hoisted(() => {
  const state = new Map<string, string>();
  const dsa = Array.from({ length: 8 }, (_, i) => ({ number: i + 1, title: `Lesson ${i + 1}`, bodyMd: "### The Rule\nAlways restate the problem before coding it." }));
  return {
    state,
    prisma: {
      dsaLearning: { findMany: async () => dsa },
      designLearning: { findMany: async () => [] },
      appState: {
        findUnique: async ({ where }: { where: { key: string } }) => (state.has(where.key) ? { key: where.key, value: state.get(where.key)! } : null),
        upsert: async ({ where, update }: { where: { key: string }; update: { value: string } }) => state.set(where.key, update.value),
      },
    },
  };
});
vi.mock("@server/lib/db", () => ({ prisma: db.prisma }));

const svc = await import("@server/features/reminders/reminders.service");
const keys = async () => (await svc.nextStack()).cards.map((c) => c.key);

describe("pinned reminder stack", () => {
  beforeEach(() => db.state.clear());

  it("shows the same 3 cards on every popup while they are only skipped", async () => {
    const first = await keys();
    expect(first).toHaveLength(3);
    for (const k of first) await svc.skip(k);
    expect(await keys()).toEqual(first);
    expect(await keys()).toEqual(first);
  });

  it("replaces only the card that got OK", async () => {
    const [a, b, c] = await keys();
    await svc.markRead(a!);
    const next = await keys();
    expect(next.slice(0, 2)).toEqual([b, c]);
    expect(next[2]).not.toBe(a);
    expect(next).toHaveLength(3);
  });

  it("never lists more skipped cards than the pinned stack holds", async () => {
    for (let i = 0; i < 5; i++) for (const k of await keys()) await svc.skip(k);
    const skipped = await svc.skippedToday();
    expect(skipped.length).toBeLessThanOrEqual(3);
  });

  it("adopts the last shown batch (old `recent` state) as the pinned stack", async () => {
    db.state.set("reminders.state", JSON.stringify({ read: [], recent: ["dsa:2", "dsa:5", "dsa:7"], cycle: 1 }));
    expect(await keys()).toEqual(["dsa:2", "dsa:5", "dsa:7"]);
  });
});
