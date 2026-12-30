import { randomUUID } from "node:crypto";
import { env } from "@server/config/env";
import { AppError } from "@server/middlewares/errorHandler";
import type { TabAnswer, TabResult } from "@/lib/browser-tab";

/**
 * Passes "read this tab" from Ask Lara to the Chrome extension (chrome-extension/) and the page back.
 * The extension keeps a request open; a job is handed to it at once. In memory: nothing is stored.
 */
const HOLD_MS = 20_000; // under the 30 s after which Chrome stops an extension's waiting request
const SEEN_MS = 5_000; // between two of its requests, e.g. while it answers
const ANSWER_MS = 7_000;

type Job = { id: string; site: string | null };
interface Bridge {
  waiting: ((job: Job) => void)[];
  jobs: Map<string, (a: TabAnswer) => void>;
  queue: Job[];
  lastSeen: number;
}
// On globalThis: a dev-server reload must not split the two sides
const store = globalThis as typeof globalThis & { __prepTabs?: Bridge };
const bridge = (): Bridge => (store.__prepTabs ??= { waiting: [], jobs: new Map(), queue: [], lastSeen: 0 });

function localOnly() {
  if (env.HOSTED) throw new AppError("Reading browser tabs works on your own machine only", 503);
}

/** The extension waits for work; null = nothing for now, ask again. */
export function nextJob(gone: AbortSignal, holdMs = HOLD_MS): Promise<Job | null> {
  localOnly();
  const b = bridge();
  b.lastSeen = Date.now();
  const queued = b.queue.shift();
  if (queued) return Promise.resolve(queued);
  return new Promise((resolve) => {
    const done = (job: Job | null) => {
      clearTimeout(timer);
      b.waiting = b.waiting.filter((w) => w !== done);
      b.lastSeen = Date.now();
      resolve(job);
    };
    const timer = setTimeout(() => done(null), holdMs);
    gone.addEventListener("abort", () => {
      done(null);
      b.lastSeen = 0;
    }, { once: true });
    b.waiting.push(done);
  });
}

export function finishJob(id: string, answer: TabAnswer) {
  localOnly();
  const resolve = bridge().jobs.get(id);
  if (!resolve) throw new AppError("Nobody is waiting for this tab any more", 404);
  resolve(answer);
}

/** Ask Lara needs a tab: `site` = a host, null = the tab in front. */
export function readTab(site: string | null, answerMs = ANSWER_MS): Promise<TabResult> {
  localOnly();
  const b = bridge();
  const hand = b.waiting[0];
  if (!hand && Date.now() - b.lastSeen > SEEN_MS) return Promise.resolve({ error: "not-connected", tabs: [] });
  return new Promise((resolve) => {
    const job = { id: randomUUID(), site };
    const done = (r: TabResult) => {
      clearTimeout(timer);
      b.jobs.delete(job.id);
      b.queue = b.queue.filter((q) => q.id !== job.id);
      resolve(r);
    };
    const timer = setTimeout(() => done({ error: "unreadable", tabs: [] }), answerMs);
    b.jobs.set(job.id, done);
    if (hand) hand(job);
    else b.queue.push(job);
  });
}
