import { findDestination } from "@/lib/navigate";
import { listProblems } from "@server/features/dsa/dsa.service";

/**
 * The link with Lara (lara/ at the repo root), the voice assistant that runs as her own app: which
 * page is in front, and "open this page". Dashboard windows hold a stream open (components/lara-link.tsx).
 */
export type DashboardEvent = { type: "go"; href: string } | { type: "refresh" };
type Page = { path: string; title: string | null };
type Dashboard = { send: (e: DashboardEvent) => void; page: Page | null; seen: number };

// On globalThis: a dev-server reload must not lose the open windows
const store = globalThis as typeof globalThis & { __prepLara?: Map<string, Dashboard> };
const dashboards = () => (store.__prepLara ??= new Map());

/** Returns how to disconnect. */
export function connect(id: string, send: Dashboard["send"]) {
  const dashboard: Dashboard = { send, page: null, seen: 0 };
  dashboards().set(id, dashboard);
  return () => {
    if (dashboards().get(id) === dashboard) dashboards().delete(id);
  };
}

let clock = 0; // an order, not a time: two reports in one millisecond still differ
export function reportPage(id: string, page: Page) {
  const d = dashboards().get(id);
  if (d) Object.assign(d, { page, seen: ++clock });
}

const front = () => [...dashboards().values()].filter((d) => d.page).sort((a, b) => b.seen - a.seen)[0] as Dashboard | undefined;

export const currentPage = () => front()?.page ?? null;

/** null = not a request to go somewhere. */
export async function go(said: string): Promise<{ say: string } | null> {
  const dashboard = front();
  const place = await findDestination(said, dashboard?.page?.path ?? "/", () => listProblems({}));
  if (!place) return null;
  if (!place.href) return { say: place.say };
  if (!dashboard) return { say: "Preparation is running, but no window of it is open." };
  dashboard.send({ type: "go", href: place.href });
  return { say: place.say };
}

/** Prep data changed outside the dashboard: reload what it shows. */
export function refreshDashboards() {
  for (const d of dashboards().values()) d.send({ type: "refresh" });
}
