/**
 * Shared cache tags, 1-week TTL constants, and smart invalidation map for both
 * client-side SWR (`lib/swr.ts`) and server-side API caching (`server/lib/cache.ts`).
 */

export const CACHE_TTL_SECONDS = 7 * 24 * 60 * 60; // 1 week (604,800s)
export const CACHE_TTL_MS = CACHE_TTL_SECONDS * 1000;

export type CacheTag =
  | "dsa"
  | "documents"
  | "lessons"
  | "review"
  | "check-ins"
  | "design"
  | "stories"
  | "scheduler"
  | "team"
  | "program"
  | "boards"
  | "concepts"
  | "annotations"
  | "chat"
  | "reminders";

export const ALL_CACHE_TAGS: readonly CacheTag[] = [
  "dsa",
  "documents",
  "lessons",
  "review",
  "check-ins",
  "design",
  "stories",
  "scheduler",
  "team",
  "program",
  "boards",
  "concepts",
  "annotations",
  "chat",
  "reminders",
];

/** Normalizes a full `/api/v1/...` or relative `/...` API path to its `/<segment>/...` form. */
export function normalizeApiPath(rawPath: string): string {
  const noQuery = rawPath.split("?")[0] ?? "/";
  return noQuery.startsWith("/api/v1") ? noQuery.slice("/api/v1".length) || "/" : noQuery;
}

/**
 * Endpoints whose results depend on the local calendar date (`todayIso()`).
 * Including the date in the cache key prevents yesterday's due/rollover data from
 * persisting past midnight during the 1-week cache window.
 */
export function isDateScopedPath(apiPath: string): boolean {
  const p = normalizeApiPath(apiPath);
  return (
    p.startsWith("/review/cards") ||
    p.startsWith("/review/practice") ||
    p.startsWith("/scheduler/gate") ||
    p.startsWith("/dsa/due") ||
    p.startsWith("/documents/lessons")
  );
}

/**
 * Returns the cache tags associated with a GET request, or `null` if the endpoint
 * must bypass caching (live systemd status, solution files, SSE streams, or cache version metadata).
 */
export function tagsForGetPath(apiPath: string): CacheTag[] | null {
  const p = normalizeApiPath(apiPath);
  if (p === "/scheduler" || p.startsWith("/cache") || p.startsWith("/chat/stream")) return null;
  if (/^\/design\/lld\/problems\/\d+\/solution$/.test(p)) return null; // files on disk: no write to invalidate it
  if (p.startsWith("/dsa")) return ["dsa"];
  if (p.startsWith("/documents/lessons")) return ["documents", "lessons"];
  if (p.startsWith("/documents")) return ["documents"];
  if (p.startsWith("/review")) return ["review"];
  if (p.startsWith("/check-ins")) return ["check-ins"];
  if (p.startsWith("/design")) return ["design"];
  if (p.startsWith("/stories")) return ["stories"];
  if (p.startsWith("/scheduler/gate")) return ["scheduler"];
  if (p.startsWith("/team")) return ["team"];
  if (p.startsWith("/program")) return ["program"];
  if (p.startsWith("/boards")) return ["boards"];
  if (p.startsWith("/concepts")) return ["concepts"];
  if (p.startsWith("/annotations")) return ["annotations"];
  if (p.startsWith("/chat")) return ["chat"];
  if (p.startsWith("/reminders")) return ["reminders"];
  return null;
}

/**
 * Returns all cache tags that must be invalidated when a mutating request (`POST`,
 * `PATCH`, `PUT`, `DELETE`) succeeds against `apiPath`.
 */
export function invalidationTagsForMutation(apiPath: string): CacheTag[] {
  const p = normalizeApiPath(apiPath);
  if (p.startsWith("/dsa")) return ["dsa", "scheduler", "review", "lessons", "documents"];
  if (p.startsWith("/documents")) return ["documents", "lessons", "scheduler"];
  if (p.startsWith("/review")) return ["review", "dsa"];
  if (p.startsWith("/check-ins")) return ["check-ins", "documents", "scheduler", "review"];
  if (/^\/design\/lld\/problems\/\d+\/solution\/run$/.test(p)) return []; // changes no data
  if (p.startsWith("/design")) return ["design", "scheduler"];
  if (p.startsWith("/stories")) return ["stories", "documents", "scheduler"];
  if (p.startsWith("/team")) return ["team", "documents", "program"];
  if (p.startsWith("/program")) return ["program", "documents", "dsa"];
  if (p.startsWith("/boards")) return ["boards"];
  if (p.startsWith("/concepts")) return ["concepts"];
  if (p.startsWith("/annotations")) return ["annotations", "chat"];
  if (p.startsWith("/chat")) return ["chat", "annotations"];
  if (p.startsWith("/reminders")) return ["reminders"];
  return [];
}

/**
 * The cache tags a dashboard page reads, by URL, so the "page updated" pill
 * (components/freshness-pill.tsx) only appears for changes that affect what you're looking at.
 */
export function tagsForPage(pathname: string): CacheTag[] {
  const p = pathname.replace(/\/+$/, "") || "/";
  if (p === "/") return ["dsa", "documents", "lessons", "review", "scheduler", "design", "stories", "check-ins"];
  if (/^\/((dsa|lld|hld|fsd|python|node)\/concepts|databases)(\/|$)/.test(p)) return ["concepts"];
  if (p.startsWith("/dsa")) return ["dsa", "program"];
  if (p.startsWith("/hld") || p.startsWith("/fsd")) return ["stories", "design", "documents", "boards", "program"];
  if (p.startsWith("/lld")) return ["design", "documents", "program"];
  if (p.startsWith("/review")) return ["review", "dsa", "reminders"];
  if (p.startsWith("/lessons")) return ["lessons", "documents", "check-ins"];
  if (p.startsWith("/doc")) return ["documents", "lessons", "stories", "check-ins"];
  if (p.startsWith("/library")) return ["documents", "program"];
  if (p.startsWith("/team")) return ["team", "program"];
  if (p.startsWith("/scheduler")) return ["scheduler", "lessons", "documents"];
  return [...ALL_CACHE_TAGS];
}
