import type { DesignKind, StoryTrack } from "@/api/types";

/**
 * Backend HLD and frontend system design are different interview rounds (frontend/lib/rounds.ts).
 * A story's `track` and a design session's `kind` say which round it belongs to.
 */
export const ROUND = {
  hld: {
    section: "HLD",
    title: "HLD · backend system design",
    check: "HLD check",
    gate: "HLD",
    design: "HLD",
    own: "an HLD",
    ownPlural: "HLDs",
    bar: "requirements and scale numbers, APIs, data model, components, the bottleneck, failure cases, trade-offs",
    titleExample: "Design a rate limiter",
  },
  fsd: {
    section: "Frontend SD",
    title: "Frontend system design",
    check: "SD check",
    gate: "SD",
    design: "frontend design",
    own: "a frontend design",
    ownPlural: "designs",
    bar: "RADIO: requirements (devices, network, data on screen), component architecture and where state lives, data model, client-server API, optimizations (Core Web Vitals, virtualization, caching, a11y, offline)",
    titleExample: "Design a news feed UI",
  },
} as const satisfies Record<StoryTrack, Record<string, string>>;

export const roundOf = (track: string | null | undefined): StoryTrack => (track === "fsd" ? "fsd" : "hld");

export const isStoryTrack = (v: unknown): v is StoryTrack => v === "hld" || v === "fsd";
export const isDesignKind = (v: unknown): v is DesignKind => v === "lld" || v === "hld" || v === "fsd";

/** LLD, HLD and frontend SD share the Sessions, Mistakes, and Plan views (components/design-pages.tsx). */
export const TRACK = {
  lld: { name: "LLD / machine coding", short: "LLD", unit: "build", units: "builds", rep: "90-minute working-code reps", guideKind: "lld" },
  hld: { name: "HLD / backend system design", short: "HLD", unit: "system", units: "systems", rep: "45-minute backend designs", guideKind: "system-design" },
  fsd: { name: "Frontend system design", short: "frontend SD", unit: "system", units: "systems", rep: "45-minute frontend designs (RADIO)", guideKind: "system-design" },
} as const satisfies Record<DesignKind, Record<string, string>>;

/** Story numbers the next lesson waits for in one round ("Story #12 …" lines of the lesson gate). */
export function waitedOnStories(
  gate: { tracks: { track: string; open: string[] }[] } | undefined,
  track: StoryTrack,
): Set<number> {
  const open = gate?.tracks.find((t) => t.track === ROUND[track].gate)?.open ?? [];
  return new Set(open.flatMap((x) => x.match(/^Story #(\d+)/)?.[1] ?? []).map(Number));
}
