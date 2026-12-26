import { prisma } from "@server/lib/db";
import { ALL_CACHE_TAGS, CACHE_TTL_MS, type CacheTag } from "@/lib/cache-tags";
import { loadDiskCache, scheduleDiskSave } from "@server/lib/disk-cache";

const VERSIONS_KEY = "cache.versions";
const MAX_ENTRIES = 500;

export type TagVersions = Record<CacheTag, number>;

interface CacheEntry<T = unknown> {
  value: T;
  tags: CacheTag[];
  versions: Record<string, number>;
  expiresAt: number;
}

const globalForCache = globalThis as unknown as {
  prepServerCache?: {
    entries: Map<string, CacheEntry>;
    inflight: Map<string, Promise<unknown>>;
    versions: TagVersions;
  };
};

function initialVersions(): TagVersions {
  const out = {} as TagVersions;
  for (const t of ALL_CACHE_TAGS) out[t] = 1;
  return out;
}

const state = (globalForCache.prepServerCache ??= {
  entries: new Map(),
  inflight: new Map(),
  versions: initialVersions(),
});

const globalForSync = globalThis as unknown as {
  prepVersionSync?: { inflight: Promise<TagVersions> | null; lastAt: number; synced: boolean };
};
const sync = (globalForSync.prepVersionSync ??= { inflight: null, lastAt: 0, synced: false });

// Desktop app: start from the cache saved on this computer (server/lib/disk-cache.ts), once per
// process. Its versions count as known, so even the first page after a launch renders without
// waiting on the database; the background check and the "page updated" pill catch anything newer.
const globalForDisk = globalThis as unknown as { prepDiskCacheLoaded?: boolean };
if (!globalForDisk.prepDiskCacheLoaded) {
  globalForDisk.prepDiskCacheLoaded = true;
  const saved = loadDiskCache<CacheEntry>();
  if (saved) {
    for (const t of ALL_CACHE_TAGS) {
      const v = saved.versions[t];
      if (typeof v === "number" && v > state.versions[t]) state.versions[t] = v;
    }
    for (const [key, entry] of saved.entries) if (!state.entries.has(key)) state.entries.set(key, entry);
    sync.synced = true;
  }
}

const persist = () =>
  scheduleDiskSave(() => ({ versions: { ...state.versions }, entries: [...state.entries.entries()] }));

async function readTagVersions(): Promise<TagVersions> {
  try {
    const row = await prisma.appState.findUnique({ where: { key: VERSIONS_KEY } });
    if (row?.value) {
      const parsed = JSON.parse(row.value) as Partial<Record<CacheTag, number>>;
      let changed = false;
      for (const t of ALL_CACHE_TAGS) {
        const remote = typeof parsed[t] === "number" ? parsed[t]! : 1;
        if (remote > state.versions[t]) {
          state.versions[t] = remote;
          changed = true;
        }
      }
      if (changed) {
        pruneStaleEntries();
        persist();
      }
    }
    sync.synced = true;
  } catch {
    // Keep serving from in-memory versions if AppState isn't available yet
  }
  sync.lastAt = Date.now();
  return { ...state.versions };
}

/**
 * Reads tag versions from Postgres (`AppState`) with a safe fallback to in-memory versions.
 * Concurrent callers share one query. Writes made elsewhere (CLI scripts, the nightly job,
 * another instance) show up here.
 */
export async function getTagVersions(): Promise<TagVersions> {
  if (process.env.NODE_ENV === "test") return { ...state.versions };
  sync.inflight ??= readTagVersions().finally(() => {
    sync.inflight = null;
  });
  return sync.inflight;
}

/**
 * Versions for a page render, without waiting on the database (stale-while-revalidate):
 * returns what this process already knows and refreshes it in the background (at most once a
 * second). Only the process's very first render waits, so a cold start never serves stale data.
 * A page rendered from older versions is caught after it loads: components/freshness-pill.tsx
 * compares them with `/api/v1/cache/versions` and offers the newer page.
 */
export async function renderTagVersions(): Promise<TagVersions> {
  if (process.env.NODE_ENV === "test") return { ...state.versions };
  if (!sync.synced) return getTagVersions();
  if (!sync.inflight && Date.now() - sync.lastAt > 1000) void getTagVersions();
  return { ...state.versions };
}

function pruneStaleEntries() {
  for (const [key, entry] of state.entries) {
    const stale = entry.tags.some((t: CacheTag) => (entry.versions[t] ?? 0) !== state.versions[t]);
    if (stale || Date.now() >= entry.expiresAt) {
      state.entries.delete(key);
    }
  }
}

/** Synchronously bumps tag versions in memory and evicts matching cached entries. */
export function bumpLocalTags(tags: CacheTag[]): TagVersions {
  if (tags.length === 0) return { ...state.versions };
  const now = Date.now();
  for (const tag of tags) {
    state.versions[tag] = Math.max(state.versions[tag] + 1, now);
  }
  pruneStaleEntries();
  persist();
  return { ...state.versions };
}

/** Bumps tag versions in memory and persists them to Postgres so other instances see the update. */
export async function invalidateTags(tags: CacheTag[]): Promise<TagVersions> {
  const next = bumpLocalTags(tags);
  if (tags.length === 0 || process.env.NODE_ENV === "test") return next;
  try {
    await prisma.appState.upsert({
      where: { key: VERSIONS_KEY },
      create: { key: VERSIONS_KEY, value: JSON.stringify(next) },
      update: { value: JSON.stringify(next) },
    });
  } catch {
    // Never fail a mutation if cache-version persistence fails
  }
  return next;
}

/** Clears every cached entry (used in tests or manual resets). */
export function clearServerCache(): void {
  state.entries.clear();
  state.inflight.clear();
  state.versions = initialVersions();
  persist();
}

/**
 * Reads `key` from the 1-week server cache if unexpired and all `tags` match `versions`.
 * Deduplicates concurrent cold misses for the same key.
 */
export async function getCached<T>(
  key: string,
  tags: CacheTag[],
  loader: () => Promise<T>,
  versions?: TagVersions
): Promise<T> {
  const activeVersions = versions ?? state.versions;
  const cached = state.entries.get(key);
  if (
    cached &&
    Date.now() < cached.expiresAt &&
    tags.every((t) => (cached.versions[t] ?? 0) === activeVersions[t])
  ) {
    return cached.value as T;
  }

  const existing = state.inflight.get(key);
  if (existing) return existing as Promise<T>;

  const snapshot: Record<string, number> = {};
  for (const t of tags) snapshot[t] = activeVersions[t];

  const promise = loader()
    .then((value) => {
      if (state.entries.size >= MAX_ENTRIES) {
        const oldestKey = state.entries.keys().next().value;
        if (oldestKey !== undefined) state.entries.delete(oldestKey);
      }
      state.entries.set(key, {
        value,
        tags,
        versions: snapshot,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });
      persist();
      return value;
    })
    .finally(() => {
      state.inflight.delete(key);
    });

  state.inflight.set(key, promise);
  return promise;
}
