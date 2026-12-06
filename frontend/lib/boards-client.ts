/**
 * Browser-side calls for the whiteboards (/api/v1/boards). Same origin, so a locked deployment's
 * Basic auth comes along with them. The board editor saves often, so it talks to the API directly
 * (like the chat stream) instead of going through Server Actions.
 */
import { invalidateSwrTags } from "@/lib/swr";

export type BoardTrack = "hld" | "fsd";
export type BoardMode = "free" | "copy" | "recall";

export interface BoardSummary {
  id: string;
  title: string;
  track: BoardTrack;
  mode: BoardMode;
  sourceKey: string | null;
  reference: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BoardScene {
  elements: unknown[];
  appState?: Record<string, unknown>;
  files?: Record<string, unknown>;
}

export interface Board extends BoardSummary {
  scene: BoardScene;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/v1/boards${path}`, {
    ...init,
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) throw new Error(body?.message ?? `HTTP ${res.status}`);
  if (init?.method && init.method !== "GET" && init.method !== "PATCH") {
    void invalidateSwrTags(["boards"]);
  }
  return body.data as T;
}

export const boardsApi = {
  list: (track: BoardTrack) => call<BoardSummary[]>(`?track=${track}`),
  get: (id: string) => call<Board>(`/${encodeURIComponent(id)}`),
  create: (input: { title: string; track: BoardTrack; mode: BoardMode; sourceKey?: string; reference?: string }) =>
    call<Board>("", { method: "POST", body: JSON.stringify(input) }),
  update: (id: string, input: { title?: string; scene?: BoardScene }) =>
    call<BoardSummary>(`/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) }),
  remove: (id: string) => call<{ deleted: string }>(`/${encodeURIComponent(id)}`, { method: "DELETE" }),
};

/** HLD pages make HLD boards; anything under /fsd makes frontend SD boards. */
export const trackForPath = (pathname: string): BoardTrack => (pathname.startsWith("/fsd") ? "fsd" : "hld");

/**
 * A title for a board made from a diagram: the page title plus the nearest heading above the
 * diagram, e.g. "Design WhatsApp · 5. High-level design".
 */
export function titleNear(el: HTMLElement | null): string {
  const page = document.querySelector("main h1")?.textContent?.trim() || document.title;
  let node: Element | null = el;
  while (node && !node.parentElement?.classList.contains("markdown")) node = node.parentElement;
  for (let prev = node?.previousElementSibling; prev; prev = prev.previousElementSibling) {
    if (/^H[1-4]$/.test(prev.tagName)) {
      const heading = prev.textContent?.trim();
      if (heading && heading !== page) return `${page} · ${heading}`.slice(0, 200);
      break;
    }
  }
  return page.slice(0, 200) || "Diagram";
}
