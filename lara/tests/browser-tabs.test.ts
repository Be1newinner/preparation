import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "@server/app";
import { tabIntent, tabNote, type TabPage } from "@/lib/browser-tab";

const API = "/api/v1/browser-tabs";
const page: TabPage = { title: "Two Sum", url: "https://leetcode.com/problems/two-sum/", selection: "", code: [{ language: "typescript", text: "const a = 1;" }], text: "Given an array" };

describe("browser tab for Lara", () => {
  it("is read only when a tab, or their work on a site, is asked about", () => {
    const cases: [string, string | null][] = [
      ["Look at my LeetCode tab.", "leetcode.com"],
      ["Look at my lead code tab.", "leetcode.com"],
      ["Check my solution on LeetCode.", "leetcode.com"],
      ["What's in my GitHub tab?", "github.com"],
      ["Look at my neat code page", "neetcode.io"],
      ["Read my MDN tab.", "developer.mozilla.org"],
      ["Look at my React docs tab.", "react.dev"],
      ["What is wrong in this tab?", null],
      ["which tabs do I have open", null],
    ];
    for (const [q, site] of cases) expect([q, tabIntent(q)]).toEqual([q, { site }]);
    for (const q of ["How is my code?", "What are the best problems on LeetCode?", "Explain LeetCode 560", "why does the tab key move focus", "How does GitHub work?"]) expect([q, tabIntent(q)]).toEqual([q, null]);
  });

  it("fits a message, and says why when there is no page", () => {
    const big = "x".repeat(20_000);
    const code = Array.from({ length: 3 }, () => ({ language: "ts", text: big }));
    const tabs = Array.from({ length: 10 }, () => ({ title: "t".repeat(120), url: "u".repeat(200) }));
    expect(tabNote(null, { page: { ...page, selection: big.slice(0, 2000), code, text: big }, tabs }).length).toBeLessThan(18_500);
    expect(tabNote(null, { page, front: false, tabs: [] })).toContain("used last");
    expect(tabNote("leetcode.com", { error: "not-open", tabs: [] })).toContain("No LeetCode tab");
    expect(tabNote(null, { error: "not-connected", tabs: [] })).toContain("extension isn't connected");
  });

  it("answers at once when the extension isn't there, and refuses anyone else its endpoints", async () => {
    const res = await request(app).post(`${API}/read`).send({ site: null }).expect(200);
    expect(res.body.data).toEqual({ error: "not-connected", tabs: [] });
    await request(app).get(`${API}/next`).expect(403);
    await request(app).options(`${API}/next`).set({ Origin: "https://evil.example", "Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "x-lara-extension" }).expect((r) => {
      expect(r.headers["access-control-allow-origin"]).toBeUndefined();
    });
  });

  it("hands the job to the waiting extension and the page back", async () => {
    const next = request(app).get(`${API}/next`).set("X-Lara-Extension", "1").then((r) => r.body.data);
    await new Promise((r) => setTimeout(r, 150));
    const read = request(app).post(`${API}/read`).send({ site: "leetcode.com" }).then((r) => r.body.data);
    const job = await next;
    expect(job.site).toBe("leetcode.com");
    const answer = { page, tabs: [] };
    await request(app).post(`${API}/jobs/${job.id}`).set("X-Lara-Extension", "1").send(answer).expect(200);
    expect(await read).toEqual(answer);
    await request(app).post(`${API}/jobs/${job.id}`).set("X-Lara-Extension", "1").send(answer).expect(404);
  });
});
