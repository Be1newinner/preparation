import request from "supertest";
import { describe, expect, it } from "vitest";
import { findDestination } from "@/lib/navigate";
import { app } from "@server/app";
import * as lara from "@server/features/lara/lara.service";

describe("navigate", () => {
  const problems = async () => [
    { id: "a", lcNumber: 875, title: "Koko Eating Bananas" },
    { id: "b", lcNumber: 1, title: "Two Sum" },
    { id: "c", lcNumber: 167, title: "Two Sum II" },
  ];
  const go = (q: string, from = "/") => findDestination(q, from, problems);

  it.each([
    ["Navigate to LC875.", "/dsa/875"],
    ["Lara, navigate to LeetCode 875", "/dsa/875"],
    ["Hey Lara, go to lead code problem 875 please.", "/dsa/875"],
    ["open LC 875 code editor", "/dsa/875/code_editor"],
    ["Navigate to Koko eating bananas", "/dsa/875"],
    ["open two sum", "/dsa/1"],
    ["Navigate to HLD boards", "/hld/boards"],
    ["Take me to the RLD page", "/lld"],
    ["open LLD 3", "/lld/3"],
    ["navigate to frontend system design concepts", "/fsd/concepts"],
    ["Go to HLD story 4", "/hld/check/4"],
    ["go to today", "/"],
    ["open the DSA mistakes page", "/dsa/learnings"],
    ["Navigate to practice recall.", "/review/practice"],
  ])("%s", async (q, href) => expect((await go(q))?.href).toBe(href));

  it("means the section you are in when only the page is named", async () => {
    expect((await go("open concepts", "/lld/3"))?.href).toBe("/lld/concepts");
  });

  it("says so when there is no such page, and leaves other requests to Claude", async () => {
    expect(await go("navigate to LC 241")).toEqual({ say: "LeetCode 241 isn't in your app, so there's no page to open." });
    expect((await go("navigate to the moon"))?.href).toBeUndefined();
    for (const q of ["go to the next part", "open my LeetCode tab", "How do I navigate a tree?", "go on", "what should I open first?"]) expect([q, await go(q)]).toEqual([q, null]);
  });
});

describe("Lara's link", () => {
  const open = (id: string) => {
    const events: lara.DashboardEvent[] = [];
    return { events, close: lara.connect(id, (e) => events.push(e)) };
  };

  it("knows the page in front, and sends only that window somewhere", async () => {
    const page = () => request(app).get("/api/v1/lara/page").expect(200).then((r) => r.body.data);
    const say = (said: string) => request(app).post("/api/v1/lara/go").send({ said }).expect(200).then((r) => r.body.data);
    expect(await page()).toBeNull();
    expect((await say("go to today")).say).toContain("no window");
    const a = open("a");
    const b = open("b");
    await request(app).post("/api/v1/lara/page").send({ id: "a", path: "/hld/stories", title: "Stories" }).expect(200);
    await request(app).post("/api/v1/lara/page").send({ id: "b", path: "/lld/3", title: "LLD 3" }).expect(200);
    expect(await page()).toEqual({ path: "/lld/3", title: "LLD 3" });
    expect((await say("open concepts")).say).toBe("Opening LLD concepts.");
    expect([a.events, b.events]).toEqual([[], [{ type: "go", href: "/lld/concepts" }]]);
    expect(await say("what is a heap?")).toBeNull();
    b.close();
    expect((await page()).path).toBe("/hld/stories");
    a.close();
  });

  it("takes only paths of this app", async () => {
    await request(app).post("/api/v1/lara/page").send({ id: "a", path: "https://evil.example", title: null }).expect(400);
  });
});
