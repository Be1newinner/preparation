import type { StoryTrack } from "@/lib/api";

/**
 * Backend HLD and frontend system design are different interview rounds, so the dashboard
 * keeps them as two sections with the same pages (check, stories, sessions, mistakes, plan).
 * A story's `track` and a design session's `kind` say which round it belongs to.
 */
export const ROUND = {
  hld: {
    section: "HLD",
    title: "HLD · backend system design",
    check: "HLD check",
    base: "/hld",
    gate: "HLD",
    design: "HLD",
    bar: "requirements and scale numbers, APIs, data model, components, the bottleneck, failure cases, trade-offs",
    titleExample: "Design a rate limiter",
    loadQuestion: "the load is 10×",
  },
  fsd: {
    section: "System design",
    title: "Frontend system design",
    check: "SD check",
    base: "/fsd",
    gate: "SD",
    design: "frontend design",
    bar: "RADIO: requirements (devices, network, data on screen), component architecture and where state lives, data model, client-server API, optimizations (Core Web Vitals, virtualization, caching, a11y, offline)",
    titleExample: "Design a news feed UI",
    loadQuestion: "10,000 items on a slow phone",
  },
} as const satisfies Record<StoryTrack, Record<string, string>>;

export const roundOf = (track: string | null | undefined): StoryTrack => (track === "fsd" ? "fsd" : "hld");
