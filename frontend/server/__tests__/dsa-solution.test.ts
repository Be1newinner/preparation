import { beforeEach, describe, expect, it, vi } from "vitest";

// One in-memory DSA problem, enough for the approved-solution endpoints.
const store = vi.hoisted(() => {
  type Problem = {
    id: string;
    lcNumber: number | null;
    title: string;
    solutionMd: string | null;
    solutionDate: string | null;
    solutionShownAt: string | null;
    attempts: never[];
  };
  const problems = new Map<string, Problem>();
  return {
    problems,
    reset: () => {
      problems.clear();
      problems.set("p1", {
        id: "p1",
        lcNumber: 704,
        title: "Binary Search",
        solutionMd: null,
        solutionDate: null,
        solutionShownAt: null,
        attempts: [],
      });
    },
    prisma: {
      dsaProblem: {
        findFirst: async ({ where }: { where: { lcNumber?: number; id?: string } }) =>
          [...problems.values()].find((p) => (where.id ? p.id === where.id : p.lcNumber === where.lcNumber)) ?? null,
        update: async ({ where, data }: { where: { id: string }; data: Partial<Problem> }) => {
          const p = problems.get(where.id)!;
          Object.assign(p, data);
          return { ...p };
        },
      },
    },
  };
});

vi.mock("@server/lib/db", () => ({ prisma: store.prisma }));

const dsa = await import("@server/features/dsa/dsa.service");

beforeEach(() => store.reset());

describe("approved DSA solutions", () => {
  it("404s with a hint when no solution is stored yet", async () => {
    await expect(dsa.getSolution("704")).rejects.toMatchObject({ statusCode: 404 });
  });

  it("saves a solution dated today by default and reads it back", async () => {
    const saved = await dsa.setSolution("704", "### Approach\nHalve the range.");
    expect(saved.solutionDate).toBe(dsa.todayIso());
    expect(await dsa.getSolution("704")).toMatchObject({ lcNumber: 704, solutionMd: "### Approach\nHalve the range." });
  });

  it("keeps an explicit approval date", async () => {
    expect((await dsa.setSolution("704", "x", "2026-12-01")).solutionDate).toBe("2026-12-01");
  });

  it("marks a solution shown once and keeps the first date", async () => {
    await expect(dsa.markSolutionShown("704")).rejects.toMatchObject({ statusCode: 404 }); // nothing to show yet
    await dsa.setSolution("704", "x");
    expect((await dsa.markSolutionShown("704", "2026-12-10")).solutionShownAt).toBe("2026-12-10");
    expect((await dsa.markSolutionShown("704", "2026-12-15")).solutionShownAt).toBe("2026-12-10");
  });

  it("dates a solution set through PATCH and clears the date when it is removed", async () => {
    await dsa.updateProblem("704", { solutionMd: "y" });
    expect(store.problems.get("p1")!.solutionDate).toBe(dsa.todayIso());
    await dsa.updateProblem("704", { solutionMd: null });
    expect(store.problems.get("p1")!.solutionDate).toBeNull();
  });
});
