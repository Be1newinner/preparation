import { dashboardRoute, resolveLink } from "@/lib/links";

const ORIGIN = "https://p.vercel.app";
const LESSON = "interviews/plan/lessons/2026-12-14.md";

describe("dashboardRoute", () => {
  it.each([
    ["/", "/"],
    ["/dsa/", "/dsa"],
    ["/dsa/1", "/dsa/1"],
    ["/dsa/learnings", "/dsa/learnings"],
    ["/review/practice", "/practice"],
    ["/review", "/review"],
    ["/library/story", "/library/story"],
    ["/hld/check/12", "/check/12"],
    ["/fsd/check", "/checks/fsd"],
    ["/lld", "/design/lld/plan"],
    ["/lld/tracker", "/design/lld/sessions"],
    ["/hld/learnings", "/design/hld/mistakes"],
    ["/fsd/plan", "/design/fsd/plan"],
    ["/hld/guides", "/design/hld/guides"],
    ["/fsd/stories", "/stories/fsd"],
    ["/doc/abc%20d", "/doc/abc%20d"],
    ["/doc/source/interviews/a%20b.md", "/doc/source/interviews/a%20b.md"],
  ])("%s → %s", (path, route) => {
    expect(dashboardRoute(path)).toBe(route);
  });

  it.each(["/lld/check", "/lld/guides", "/hld/plan/3", "/settings", "/excalidraw/1"])("%s has no screen", (path) => {
    expect(dashboardRoute(path)).toBeNull();
  });

  it("survives a malformed escape", () => {
    expect(dashboardRoute("/dsa/%E0%A4%A")).toBe("/dsa/%25E0%25A4%25A");
  });
});

describe("resolveLink", () => {
  it("opens app screens for dashboard paths, including old localhost links", () => {
    expect(resolveLink("/dsa/1?x=1#y", LESSON, ORIGIN)).toEqual({ type: "route", href: "/dsa/1" });
    expect(resolveLink("http://localhost:9121/hld/check/4", LESSON, ORIGIN)).toEqual({ type: "route", href: "/check/4" });
  });

  it("sends dashboard pages the app lacks to the site", () => {
    expect(resolveLink("/settings", LESSON, ORIGIN)).toEqual({ type: "external", url: `${ORIGIN}/settings` });
  });

  it("keeps web links and anchors", () => {
    expect(resolveLink("https://leetcode.com/problems/two-sum/", LESSON, ORIGIN)).toEqual({ type: "external", url: "https://leetcode.com/problems/two-sum/" });
    expect(resolveLink("mailto:a@b.c", LESSON, ORIGIN).type).toBe("external");
    expect(resolveLink("#answer", LESSON, ORIGIN)).toEqual({ type: "anchor", id: "answer" });
  });

  it("refuses script and other schemes", () => {
    expect(resolveLink("javascript:alert(1)", LESSON, ORIGIN)).toEqual({ type: "none" });
    expect(resolveLink("JavaScript:alert(1)", LESSON, ORIGIN)).toEqual({ type: "none" });
    expect(resolveLink("data:text/html,x", LESSON, ORIGIN)).toEqual({ type: "none" });
    expect(resolveLink("   ", LESSON, ORIGIN)).toEqual({ type: "none" });
  });

  it("resolves relative markdown files against the document", () => {
    expect(resolveLink("../system-design/hld/README.md#start", "interviews/plan/x.md", ORIGIN)).toEqual({
      type: "route",
      href: "/doc/source/interviews/system-design/hld/README.md",
    });
    expect(resolveLink("./a%20b.md", "interviews/plan/x.md", ORIGIN)).toEqual({ type: "route", href: "/doc/source/interviews/plan/a%20b.md" });
  });

  it("opens screens for files that moved into the database", () => {
    expect(resolveLink("../dsa/progress-tracker.md", "interviews/plan/x.md", ORIGIN)).toEqual({ type: "route", href: "/dsa" });
    expect(resolveLink("review-queue.md", "interviews/plan/x.md", ORIGIN)).toEqual({ type: "route", href: "/review" });
  });

  it("ignores relative links it can't place", () => {
    expect(resolveLink("diagram.png", LESSON, ORIGIN)).toEqual({ type: "none" });
    expect(resolveLink("other.md", null, ORIGIN)).toEqual({ type: "none" });
  });
});
