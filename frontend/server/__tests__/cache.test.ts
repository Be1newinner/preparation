import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { app } from "@server/app";
import { clearServerCache, getCached, getTagVersions, invalidateTags } from "@server/lib/cache";
import {
  CACHE_TTL_MS,
  CACHE_TTL_SECONDS,
  invalidationTagsForMutation,
  isDateScopedPath,
  tagsForGetPath,
} from "@/lib/cache-tags";

describe("cache tags & 1-week TTL", () => {
  it("configures a 1-week cache TTL", () => {
    expect(CACHE_TTL_SECONDS).toBe(604_800);
    expect(CACHE_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it("maps GET paths and mutations to the right domain tags", () => {
    expect(tagsForGetPath("/dsa/stats")).toEqual(["dsa"]);
    expect(tagsForGetPath("/documents/lessons")).toEqual(["documents", "lessons"]);
    expect(tagsForGetPath("/scheduler")).toBeNull();
    expect(tagsForGetPath("/cache/versions")).toBeNull();

    expect(invalidationTagsForMutation("/dsa/problems/121/attempts")).toEqual(["dsa", "scheduler", "review", "lessons", "documents"]);
    expect(invalidationTagsForMutation("/boards/abc")).toEqual(["boards"]);
    expect(isDateScopedPath("/review/cards")).toBe(true);
    expect(isDateScopedPath("/dsa/weeks")).toBe(false);
  });
});

describe("server cache & smart invalidation", () => {
  beforeEach(() => clearServerCache());
  afterEach(() => vi.useRealTimers());

  it("serves cached entries for up to 1 week and invalidates only affected tags", async () => {
    const dsaLoader = vi.fn(async () => ({ solved: 10 }));
    const boardsLoader = vi.fn(async () => [{ id: "b1" }]);

    expect(await getCached("/dsa/stats", ["dsa"], dsaLoader)).toEqual({ solved: 10 });
    expect(await getCached("/dsa/stats", ["dsa"], dsaLoader)).toEqual({ solved: 10 });
    expect(await getCached("/boards?track=hld", ["boards"], boardsLoader)).toEqual([{ id: "b1" }]);
    expect(dsaLoader).toHaveBeenCalledTimes(1);
    expect(boardsLoader).toHaveBeenCalledTimes(1);

    await invalidateTags(["dsa"]);

    const dsaLoader2 = vi.fn(async () => ({ solved: 11 }));
    expect(await getCached("/dsa/stats", ["dsa"], dsaLoader2)).toEqual({ solved: 11 });
    // Unrelated tag remains cached
    expect(await getCached("/boards?track=hld", ["boards"], boardsLoader)).toEqual([{ id: "b1" }]);
    expect(dsaLoader2).toHaveBeenCalledTimes(1);
    expect(boardsLoader).toHaveBeenCalledTimes(1);
  });

  it("expires entries after 1 week", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T00:00:00Z"));
    const loader = vi.fn(async () => ({ count: 1 }));
    await getCached("/review/cards@2026-12-01", ["review"], loader);
    expect(loader).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(6 * 24 * 60 * 60 * 1000);
    await getCached("/review/cards@2026-12-01", ["review"], loader);
    expect(loader).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(2 * 24 * 60 * 60 * 1000);
    await getCached("/review/cards@2026-12-01", ["review"], loader);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("does not invalidate tags when a mutation returns a 4xx validation error", async () => {
    const before = await getTagVersions();
    const res = await request(app)
      .post("/api/v1/boards")
      .set("Content-Type", "application/json")
      .send({});
    expect(res.status).toBe(400);
    expect(res.headers["x-cache-tags-bumped"]).toBeUndefined();
    const after = await getTagVersions();
    expect(after.boards).toBe(before.boards);
  });
});
