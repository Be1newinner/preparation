/**
 * Keeps the server cache (server/lib/cache.ts) on disk, only when the app runs inside the desktop
 * app: Electron (electron/main.cjs) passes PREP_CACHE_DIR, the OS's per-user app-data folder
 * (Linux ~/.config/Preparation, macOS ~/Library/Application Support/Preparation, Windows
 * %APPDATA%\Preparation). Wherever the app is started from, it opens the same cache, so the first
 * page after a launch shows at once and the "page updated" pill catches anything newer.
 * Plain `next dev` / `next start` (the nightly job, Vercel) set no PREP_CACHE_DIR: memory only.
 *
 * One JSON file, written at most every couple of seconds, atomically (temp file + rename).
 * A different build discards it, so old response shapes never reach new code.
 */
import fs from "node:fs";
import path from "node:path";

const FORMAT = 1;
const FILE_NAME = "server-cache.json";
const SAVE_DELAY_MS = 2000;

const dir = process.env.PREP_CACHE_DIR;
export const diskCacheEnabled = Boolean(dir) && process.env.NODE_ENV !== "test";

function buildId(): string {
  let id = "unbuilt";
  try {
    id = fs.readFileSync(path.join(process.cwd(), ".next", "BUILD_ID"), "utf8").trim();
  } catch {
    // dev server before any production build
  }
  return `${process.env.NODE_ENV ?? "production"}:${id}`;
}

export interface DiskSnapshot<E> {
  versions: Record<string, number>;
  entries: [string, E][];
}

interface DiskFile<E> extends DiskSnapshot<E> {
  format: number;
  build: string;
  savedAt: string;
}

/** The saved cache, or null when there is none, it is from another build, or it can't be read. */
export function loadDiskCache<E extends { expiresAt: number }>(): DiskSnapshot<E> | null {
  if (!diskCacheEnabled) return null;
  try {
    const file = JSON.parse(fs.readFileSync(path.join(dir!, FILE_NAME), "utf8")) as DiskFile<E>;
    if (file.format !== FORMAT || file.build !== buildId()) return null;
    const now = Date.now();
    return { versions: file.versions ?? {}, entries: (file.entries ?? []).filter(([, e]) => e.expiresAt > now) };
  } catch {
    return null; // first launch, or a damaged file: start empty
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;
let writing: Promise<void> = Promise.resolve();

/** Saves `snapshot()` a moment from now; repeated calls within the delay write once. */
export function scheduleDiskSave<E>(snapshot: () => DiskSnapshot<E>): void {
  if (!diskCacheEnabled || timer) return;
  timer = setTimeout(() => {
    timer = null;
    writing = writing.then(() => write(snapshot())).catch(() => {});
  }, SAVE_DELAY_MS);
  timer.unref?.();
}

async function write<E>(snapshot: DiskSnapshot<E>): Promise<void> {
  const target = path.join(dir!, FILE_NAME);
  const temp = `${target}.${process.pid}.tmp`;
  const body: DiskFile<E> = { format: FORMAT, build: buildId(), savedAt: new Date().toISOString(), ...snapshot };
  await fs.promises.mkdir(dir!, { recursive: true, mode: 0o700 });
  await fs.promises.writeFile(temp, JSON.stringify(body), { mode: 0o600 });
  await fs.promises.rename(temp, target); // replaces the old file in one step (also on Windows)
}
