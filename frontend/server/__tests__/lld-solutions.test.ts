import { describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "@server/app";
import { readSolution, runSolution } from "@server/features/design/lld-solutions.service";
import { invalidationTagsForMutation, tagsForGetPath } from "@/lib/cache-tags";

describe("LLD solutions", () => {
  it("returns the problem's files and the shared ones they import", async () => {
    const paths = (await readSolution(5)).map((f) => f.path);
    expect(paths).toContain("sde2-backend/05-parking-lot/README.md");
    expect(paths).toContain("sde2-backend/05-parking-lot/src/services/parking-lot.ts");
    expect(paths).toContain("shared/clock.ts");
    expect(paths.every((p) => p.startsWith("sde2-backend/05-parking-lot/") || p.startsWith("shared/"))).toBe(true);
  });

  it("adds the shared Python files only to solutions with a Python version", async () => {
    const [parkingLot, apiClient] = await Promise.all([readSolution(5), readSolution(70)]);
    expect(parkingLot.some((f) => f.path.endsWith(".py"))).toBe(false);
    const paths = apiClient.map((f) => f.path);
    expect(paths).toContain("fde/70-resilient-api-client/python/demo.py");
    expect(paths).toContain("fde/70-resilient-api-client/demo.ts");
    expect(paths).toContain("shared/checks.py");
  });

  it("is empty when there is no solution", async () => {
    expect(await readSolution(9999)).toEqual([]);
  });

  it("runs demo.ts, without the app's environment", async () => {
    const run = await runSolution(5);
    expect(run.command).toBe("node sde2-backend/05-parking-lot/demo.ts");
    expect(run.exitCode).toBe(0);
    expect(run.output).toContain("✓ the fee is capped");
    expect(invalidationTagsForMutation("/design/lld/problems/5/solution/run")).toEqual([]);
  });

  it("runs the Python version of every FDE solution", async () => {
    const runs = await Promise.all([70, 71, 72, 73, 74, 75, 76].map((n) => runSolution(n, "python")));
    expect(runs.map((r) => r.exitCode)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(runs[0].command).toBe("python3 fde/70-resilient-api-client/python/demo.py");
    await expect(runSolution(5, "python")).rejects.toThrow(/no python solution/);
  });

  it("only accepts the languages it knows", async () => {
    const url = "/api/v1/design/lld/problems/70/solution/run";
    expect((await request(app).post(`${url}?language=ruby`)).status).toBe(400);
    const res = await request(app).post(`${url}?language=python`);
    expect([res.status, res.body.data.exitCode]).toEqual([200, 0]);
  });

  it("has nothing to run when there is no solution", async () => {
    await expect(runSolution(9999)).rejects.toThrow(/no solution/);
  });

  it("is never cached, unlike the plan", () => {
    expect(tagsForGetPath("/design/lld/problems/5/solution")).toBeNull();
    expect(tagsForGetPath("/design/lld/problems/5")).toEqual(["design"]);
  });
});
