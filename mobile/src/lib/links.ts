/**
 * Where a link inside markdown goes on the phone. Lessons and stories link to dashboard pages
 * (/dsa/1, /hld/check/12), to other markdown files by relative repo path (../dsa/README.md),
 * and to the web. Ported from toDashboardHref in frontend/components/markdown.tsx, with the
 * web dashboard's routes mapped to this app's screens.
 */

export type LinkTarget =
  | { type: "route"; href: string }
  | { type: "external"; url: string }
  | { type: "anchor"; id: string }
  | { type: "none" };

/** Files whose data moved into the database (and were deleted) open their screen instead. */
const MOVED: Record<string, string> = {
  "interviews/dsa/progress-tracker.md": "/dsa",
  "interviews/dsa/learnings.md": "/dsa/learnings",
  "interviews/plan/review-queue.md": "/review",
  "lld/progress-tracker.md": "/design/lld/sessions",
  "interviews/system-design/lld/backend-builds.md": "/design/lld/plan",
  "interviews/system-design/lld/frontend-builds.md": "/design/lld/plan",
  "interviews/system-design/hld/backend-systems.md": "/design/hld/plan",
  "interviews/system-design/hld/frontend-system-design.md": "/design/hld/plan",
  "interviews/system-design/schedule.md": "/design/lld/plan",
  "interviews/system-design/daily-stories.md": "/library/story",
};

const encodePath = (p: string) => p.split("/").map(encodeURIComponent).join("/");

const safeDecode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/** A web dashboard path (no query or hash) → this app's route, or null if the app has no such screen. */
export function dashboardRoute(path: string): string | null {
  const p = path.replace(/\/+$/, "") || "/";
  if (p === "/") return "/";
  if (p === "/lld") return "/design/lld/plan";
  let m: RegExpMatchArray | null;
  if ((m = p.match(/^\/doc\/source\/(.+)$/))) return `/doc/source/${encodePath(safeDecode(m[1]!))}`;
  if ((m = p.match(/^\/doc\/([^/]+)$/))) return `/doc/${encodeURIComponent(safeDecode(m[1]!))}`;
  if (p === "/dsa" || p === "/dsa/learnings" || p === "/dsa/plan") return p;
  if ((m = p.match(/^\/dsa\/([^/]+)$/))) return `/dsa/${encodeURIComponent(safeDecode(m[1]!))}`;
  if (p === "/review/practice") return "/practice";
  if (p === "/review" || p === "/lessons" || p === "/team" || p === "/scheduler") return p;
  if (p === "/library") return "/library";
  if ((m = p.match(/^\/library\/([^/]+)$/))) return `/library/${encodeURIComponent(safeDecode(m[1]!))}`;
  if ((m = p.match(/^\/(lld|hld|fsd)\/(tracker|learnings|plan|guides|stories|check)(?:\/(\d+))?$/))) {
    const [, kind, page, n] = m;
    if (page === "check") return n ? `/check/${n}` : kind === "lld" ? null : `/checks/${kind}`;
    if (n) return null;
    if (page === "tracker") return `/design/${kind}/sessions`;
    if (page === "learnings") return `/design/${kind}/mistakes`;
    if (page === "plan") return `/design/${kind}/plan`;
    if (kind === "lld") return null;
    if (page === "guides") return `/design/${kind}/guides`;
    return `/stories/${kind}`;
  }
  return null;
}

/**
 * Resolves a markdown link. `basePath` is the repo path of the document being read (its
 * `sourcePath`), so relative links resolve; `origin` is the Prep site, for dashboard pages the
 * app doesn't have (they open in the browser).
 */
export function resolveLink(href: string, basePath: string | null | undefined, origin: string): LinkTarget {
  let h = href.trim().replace(/^https?:\/\/(?:localhost|127\.0\.0\.1):9121\b/, "");
  if (!h) return { type: "none" };
  if (h.startsWith("#")) return { type: "anchor", id: h.slice(1) };
  if (/^https?:\/\//i.test(h) || /^mailto:/i.test(h)) return { type: "external", url: h };
  if (/^[a-z][a-z0-9+.-]*:/i.test(h)) return { type: "none" }; // javascript:, data:, file:, …

  if (h.startsWith("/")) {
    const path = h.split(/[?#]/)[0]!;
    const route = dashboardRoute(path);
    if (route) return { type: "route", href: route };
    return { type: "external", url: `${origin}${h}` };
  }

  if (!basePath) return { type: "none" };
  // The app opens the whole document; a #section in another file isn't scrolled to
  const [file = ""] = h.split("#");
  const parts = basePath.split("/").slice(0, -1); // directory of the current file
  for (const seg of file.split("?")[0]!.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg && seg !== ".") parts.push(seg);
  }
  const resolved = safeDecode(parts.join("/"));
  const moved = MOVED[resolved];
  if (moved) return { type: "route", href: moved };
  if (!resolved.endsWith(".md")) return { type: "none" };
  return { type: "route", href: `/doc/source/${encodePath(resolved)}` };
}
