"use client";

import { mutate, type Cache, type State } from "swr";
import { ALL_CACHE_TAGS, CACHE_TTL_MS, tagsForGetPath, type CacheTag } from "@/lib/cache-tags";

const STORAGE_KEY = "prep.swr.cache.v1";
const VERSIONS_KEY = "prep.swr.versions.v1";
const MAX_STORED_ENTRIES = 250;

interface StoredEntry {
  state: State<unknown, unknown>;
  savedAt: number;
}

export function tagsForSwrKey(key: string): CacheTag[] {
  if (key === "claude:account" || key.startsWith("chat:")) return ["chat"];
  return tagsForGetPath(key) ?? [];
}

/**
 * Persistent 1-week `localStorage`-backed cache provider for SWR.
 * Entries remain cached across reloads for up to 7 days unless invalidated by tag updates.
 */
export function createPersistentSwrProvider(): Cache<unknown> {
  const map = new Map<string, State<unknown, unknown>>();
  const timestamps = new Map<string, number>();

  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, StoredEntry>;
        const cutoff = Date.now() - CACHE_TTL_MS;
        for (const [k, entry] of Object.entries(parsed)) {
          if (entry && typeof entry.savedAt === "number" && entry.savedAt >= cutoff && entry.state?.data !== undefined) {
            map.set(k, entry.state);
            timestamps.set(k, entry.savedAt);
          }
        }
      }
    } catch {
      // Ignore corrupt or unavailable localStorage
    }
  }

  let flushTimer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    if (typeof window === "undefined") return;
    try {
      const now = Date.now();
      const cutoff = now - CACHE_TTL_MS;
      const entries: [string, StoredEntry][] = [];
      for (const [k, state] of map.entries()) {
        if (state.data === undefined || state.error) continue;
        const savedAt = timestamps.get(k) ?? now;
        if (savedAt >= cutoff) entries.push([k, { state: { data: state.data }, savedAt }]);
      }
      entries.sort((a, b) => b[1].savedAt - a[1].savedAt);
      const trimmed = Object.fromEntries(entries.slice(0, MAX_STORED_ENTRIES));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore quota / private-browsing errors
    }
  };

  const scheduleFlush = () => {
    if (typeof window === "undefined") return;
    clearTimeout(flushTimer);
    flushTimer = setTimeout(flush, 300);
  };

  if (typeof window !== "undefined") {
    window.addEventListener("beforeunload", flush);
  }

  return {
    get(key: string) {
      const savedAt = timestamps.get(key);
      if (savedAt !== undefined && Date.now() - savedAt >= CACHE_TTL_MS) {
        map.delete(key);
        timestamps.delete(key);
        scheduleFlush();
        return undefined;
      }
      return map.get(key);
    },
    set(key: string, value: State<unknown, unknown>) {
      map.set(key, value);
      if (value.data !== undefined && !value.error) {
        timestamps.set(key, Date.now());
        scheduleFlush();
      }
    },
    delete(key: string) {
      map.delete(key);
      timestamps.delete(key);
      scheduleFlush();
    },
    keys() {
      return map.keys();
    },
  };
}

export async function swrFetcher<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const body = (await res.json().catch(() => null)) as { success?: boolean; data?: T; message?: string } | null;
  if (!res.ok || !body?.success) {
    throw new Error(body?.message ?? `HTTP ${res.status}`);
  }
  return body.data as T;
}

function readStoredVersions(): Partial<Record<CacheTag, number>> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(VERSIONS_KEY) ?? "{}") as Partial<Record<CacheTag, number>>;
  } catch {
    return {};
  }
}

function writeStoredVersions(versions: Partial<Record<CacheTag, number>>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(VERSIONS_KEY, JSON.stringify(versions));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Invalidates all SWR keys belonging to any tag in `tags`, triggering revalidation
 * for active mounted hooks and clearing stale cached entries.
 */
export async function invalidateSwrTags(tags: CacheTag[]): Promise<void> {
  if (tags.length === 0) return;
  const tagSet = new Set(tags);
  const local = readStoredVersions();
  const now = Date.now();
  for (const t of tags) {
    local[t] = Math.max((local[t] ?? 0) + 1, now);
  }
  writeStoredVersions(local);

  await mutate(
    (key) => typeof key === "string" && tagsForSwrKey(key).some((t) => tagSet.has(t)),
    undefined,
    { revalidate: true }
  );
}

let syncing: Promise<void> | null = null;

/**
 * Checks `/api/v1/cache/versions` and invalidates only the SWR tags whose server
 * version has advanced since this browser last saw them (catching CLI/cron/other-tab writes).
 */
export function syncSwrVersions(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  syncing ??= (async () => {
    try {
      const res = await fetch("/api/v1/cache/versions", { cache: "no-store" });
      const body = (await res.json().catch(() => null)) as {
        success?: boolean;
        data?: { versions?: Partial<Record<CacheTag, number>> };
      } | null;
      const remote = body?.success ? body.data?.versions : undefined;
      if (!remote) return;

      const local = readStoredVersions();
      const changed: CacheTag[] = [];
      for (const tag of ALL_CACHE_TAGS) {
        const r = remote[tag] ?? 1;
        const l = local[tag];
        if ((l === undefined && r > 1) || (l !== undefined && r > l)) {
          changed.push(tag);
        }
        local[tag] = Math.max(l ?? 0, r);
      }
      writeStoredVersions(local);

      if (changed.length > 0) {
        const set = new Set(changed);
        await mutate(
          (key) => typeof key === "string" && tagsForSwrKey(key).some((t) => set.has(t)),
          undefined,
          { revalidate: true }
        );
      }
    } catch {
      // Offline or unauthenticated: keep serving from 1-week cache
    }
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}
