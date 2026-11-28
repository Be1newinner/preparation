import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => {
  const state = new Map<string, string>();
  const cards = new Map<string, { code: string; box: number; nextDue: string | null; retired: boolean; holdNote: string | null }>();
  const txCalls: { ops: unknown[]; options?: unknown }[] = [];

  const prisma = {
    appState: {
      findUnique: vi.fn(async ({ where }: { where: { key: string } }) =>
        state.has(where.key) ? { key: where.key, value: state.get(where.key)! } : null
      ),
      upsert: vi.fn(async ({ where, update }: { where: { key: string }; update: { value: string } }) => {
        state.set(where.key, update.value);
        return { key: where.key, value: update.value };
      }),
    },
    reviewCard: {
      findMany: vi.fn(async ({ where }: { where: { nextDue?: { lt?: string } } }) =>
        [...cards.values()].filter(
          (c) => !c.retired && c.holdNote === null && c.nextDue !== null && (!where.nextDue?.lt || c.nextDue < where.nextDue.lt)
        )
      ),
      groupBy: vi.fn(async ({ where }: { where: { nextDue?: { gte?: string } } }) => {
        const counts = new Map<string, number>();
        for (const c of cards.values()) {
          if (!c.retired && c.holdNote === null && c.nextDue !== null && (!where.nextDue?.gte || c.nextDue >= where.nextDue.gte)) {
            counts.set(c.nextDue, (counts.get(c.nextDue) ?? 0) + 1);
          }
        }
        return [...counts.entries()].map(([nextDue, _count]) => ({ nextDue, _count }));
      }),
      update: vi.fn(),
    },
    $executeRaw: vi.fn(async (_strings: TemplateStringsArray, ...values: unknown[]) => {
      const joined = values[0] as { values?: string[] };
      const flat = joined?.values ?? [];
      for (let i = 0; i < flat.length; i += 2) {
        const card = cards.get(flat[i]!);
        if (card) card.nextDue = flat[i + 1]!;
      }
      return flat.length / 2;
    }),
    $transaction: vi.fn(async (ops: Promise<unknown>[], options?: unknown) => {
      txCalls.push({ ops, options });
      return Promise.all(ops);
    }),
  };

  return { state, cards, txCalls, prisma };
});

vi.mock("@server/lib/db", () => ({ prisma: db.prisma }));

const { DAILY_DECK, addDays, ensureRolledOver, nextState, rollOver } = await import("@server/features/review/review.service");

describe("Leitner box moves", () => {
  it("moves up one box on ✅ and schedules by the new box", () => {
    expect(nextState(1, "correct", "2026-10-28")).toEqual({ box: 2, nextDue: "2026-10-31", retired: false });
    expect(nextState(4, "correct", "2026-10-28")).toEqual({ box: 5, nextDue: "2026-11-27", retired: false });
  });

  it("retires a card answered correctly in box 5", () => {
    expect(nextState(5, "correct", "2026-10-28")).toEqual({ box: 5, nextDue: null, retired: true });
  });

  it("sends 🟡 and ❌ back to box 1, due tomorrow", () => {
    expect(nextState(4, "partial", "2026-10-28")).toEqual({ box: 1, nextDue: "2026-10-29", retired: false });
    expect(nextState(3, "missed", "2026-10-31")).toEqual({ box: 1, nextDue: "2026-11-01", retired: false });
  });

  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2027-02-27", 2)).toBe("2027-03-01");
  });
});

describe("rollOver", () => {
  beforeEach(() => {
    db.state.clear();
    db.cards.clear();
    db.txCalls.length = 0;
    vi.clearAllMocks();
  });

  it("returns 0 immediately when today has already been rolled over", async () => {
    db.state.set("review.last-rollover", "2026-11-28");
    await expect(rollOver("2026-11-28")).resolves.toBe(0);
    expect(db.prisma.reviewCard.findMany).not.toHaveBeenCalled();
    expect(db.prisma.$transaction).not.toHaveBeenCalled();
  });

  it("updates only the marker when no cards are overdue", async () => {
    db.cards.set("Q1", { code: "Q1", box: 1, nextDue: "2026-11-28", retired: false, holdNote: null });
    await expect(rollOver("2026-11-28")).resolves.toBe(0);
    expect(db.state.get("review.last-rollover")).toBe("2026-11-28");
    expect(db.prisma.$transaction).not.toHaveBeenCalled();
    expect(db.prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it("batches all overdue card updates into a single bulk query without a transaction", async () => {
    // 3 cards already due today, so today has room for 7 more before overflowing to tomorrow
    for (let i = 1; i <= 3; i++) {
      db.cards.set(`Q${i}`, { code: `Q${i}`, box: 2, nextDue: "2026-11-28", retired: false, holdNote: null });
    }
    // 25 overdue cards across past days
    for (let i = 10; i < 35; i++) {
      db.cards.set(`Q${i}`, { code: `Q${i}`, box: (i % 3) + 1, nextDue: i < 20 ? "2026-11-20" : "2026-11-25", retired: false, holdNote: null });
    }

    const moved = await rollOver("2026-11-28");
    expect(moved).toBe(25);
    expect(db.state.get("review.last-rollover")).toBe("2026-11-28");

    // Must not issue N per-card updates; must use 1 bulk $executeRaw (no $transaction)
    expect(db.prisma.reviewCard.update).not.toHaveBeenCalled();
    expect(db.prisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(db.prisma.$transaction).not.toHaveBeenCalled();

    const countFor = (d: string) => [...db.cards.values()].filter((c) => c.nextDue === d).length;
    expect(countFor("2026-11-28")).toBe(DAILY_DECK);
    expect(countFor("2026-11-29")).toBe(DAILY_DECK);
    expect(countFor("2026-11-30")).toBe(8);
  });

  it("shares one in-flight rollover across concurrent ensureRolledOver calls", async () => {
    db.cards.set("Q1", { code: "Q1", box: 1, nextDue: "2026-11-01", retired: false, holdNote: null });
    const [a, b] = await Promise.all([ensureRolledOver(), ensureRolledOver()]);
    expect(a).toBe(1);
    expect(b).toBe(1);
    expect(db.prisma.$executeRaw).toHaveBeenCalledTimes(1);
  });
});
