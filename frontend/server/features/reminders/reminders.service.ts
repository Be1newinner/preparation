import { prisma } from "@server/lib/db";
import { AppError } from "@server/middlewares/errorHandler";
import { todayIso } from "@server/features/dsa/dsa.service";

/**
 * Reminder stack: the popup that shows learnings (DSA, LLD, HLD) and free notes (terms, facts)
 * at random on every page. The stack is pinned: the same 3 cards come back in every popup until
 * the student presses OK ("I read it") on each one. SKIP only hides a card for this popup; it
 * returns with the others next time, so skips never pile up. Only an OK frees a slot, and the
 * next popup fills it with a new unread card. Once every item is read, a new cycle starts.
 * State lives in AppState (no table): `reminders.state` and `reminders.notes`.
 */

const STATE_KEY = "reminders.state";
const NOTES_KEY = "reminders.notes";
const QUICK_KEY = "reminders.quick"; // key → hand-written one-liner
const SKIPS_KEY = "reminders.skips"; // { date, keys }: skipped today
const STACK_SIZE = 3;

export type ReminderKind = "dsa" | "lld" | "hld" | "fsd" | "note";
export interface Reminder {
  key: string; // dsa:17 | lld:4 | hld:1 | fsd:1 | note:2
  kind: ReminderKind;
  title: string;
  quick: string; // the one-or-two-line version shown first
  bodyMd: string; // the full text, behind "More"
}
interface State {
  read: string[];
  pinned?: string[]; // the current stack: shown in every popup until each one is OK'd
  recent?: string[]; // legacy (before pinning): the last batch shown, used as the first pinned stack
  cycle: number;
}
interface Note {
  id: number;
  title: string;
  bodyMd: string;
  createdAt: string;
}

const EMPTY: State = { read: [], pinned: [], cycle: 1 };

async function load<T>(key: string, fallback: T): Promise<T> {
  const row = await prisma.appState.findUnique({ where: { key } });
  if (!row) return fallback;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return fallback;
  }
}
const save = (key: string, value: unknown) =>
  prisma.appState.upsert({ where: { key }, create: { key, value: JSON.stringify(value) }, update: { value: JSON.stringify(value) } });

const QUICK_MAX = 180;

/** Plain text for a one-liner: no tables, code blocks, math, list numbers or markdown marks. */
function plain(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " ")
    .split("\n")
    .filter((l) => !l.trim().startsWith("|") && !l.trim().startsWith("###"))
    .join(" ")
    .replace(/(^|\s)(\d+\.|[*-])\s+/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Cut at a sentence end (or a word) so the quick read stays one or two lines. */
function clip(text: string): string {
  const t = plain(text);
  if (t.length <= QUICK_MAX) return t;
  const head = t.slice(0, QUICK_MAX);
  const end = Math.max(head.lastIndexOf(". "), head.lastIndexOf("; "));
  return end > 60 ? head.slice(0, end + 1) : `${head.slice(0, head.lastIndexOf(" "))}…`;
}

/** Fallback quick read: "The Rule" of a learning, else the first paragraph. Overrides win (see setQuick). */
function quickOf(bodyMd: string): string {
  const rule = /###\s*The Rule\s*\n([\s\S]*?)(?=\n###|$)/i.exec(bodyMd)?.[1];
  const q = clip(rule ?? bodyMd.split(/\n\s*\n/)[0] ?? bodyMd);
  return q.length >= 25 ? q : "Tap More for the details.";
}

async function allItems(): Promise<Reminder[]> {
  const [dsa, design, notes, quick] = await Promise.all([
    prisma.dsaLearning.findMany({ orderBy: { number: "asc" } }),
    prisma.designLearning.findMany({ orderBy: [{ kind: "asc" }, { number: "asc" }] }),
    load<Note[]>(NOTES_KEY, []),
    load<Record<string, string>>(QUICK_KEY, {}),
  ]);
  return withQuick(quick, [
    ...dsa.map(
      (l): Reminder => ({
        key: `dsa:${l.number}`,
        kind: "dsa",
        title: l.title.replace(/\s*\((LC|re-solve)[^)]*\)\s*$/i, ""),
        quick: quickOf(l.bodyMd),
        bodyMd: l.bodyMd,
      })
    ),
    ...design.map(
      (l): Reminder => ({
        key: `${l.kind}:${l.number}`,
        kind: l.kind as ReminderKind,
        title: l.mistake.replace(/\*\*/g, "").split(/[.:]/)[0]!.slice(0, 80),
        quick: clip(l.rule),
        bodyMd: `**Mistake.** ${l.mistake}\n\n**Seen in.** ${l.seenIn}\n\n**Rule.** ${l.rule}`,
      })
    ),
    ...notes.map((n): Reminder => ({ key: `note:${n.id}`, kind: "note", title: stripLocalhost(n.title), quick: quickOf(stripLocalhost(n.bodyMd)), bodyMd: stripLocalhost(n.bodyMd) })),
  ]);
}

const withQuick = (overrides: Record<string, string>, items: Reminder[]) =>
  items.map((i) => (overrides[i.key] ? { ...i, quick: overrides[i.key]! } : i));

/** A hand-written one-liner for an item (what the card shows first). */
export async function setQuick(key: string, text: string) {
  const items = await allItems();
  if (!items.some((i) => i.key === key)) throw new AppError(`Reminder ${key} not found`, 404);
  const quick = await load<Record<string, string>>(QUICK_KEY, {});
  quick[key] = text.trim();
  await save(QUICK_KEY, quick);
  return { key, quick: quick[key] };
}

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * The pinned stack: the same (up to) 3 unread cards until each is OK'd. Slots freed by OK are
 * filled with random unread cards. Starts a new cycle when everything has been read.
 */
export async function nextStack() {
  const items = await allItems();
  const byKey = new Map(items.map((i) => [i.key, i]));
  const state = await load<State>(STATE_KEY, EMPTY);
  let read = state.read.filter((k) => byKey.has(k));
  let cycle = state.cycle;
  let unread = items.filter((i) => !read.includes(i.key));
  if (items.length > 0 && unread.length === 0) {
    read = [];
    cycle += 1;
    unread = items;
  }
  // keep the pinned cards that still exist and are unread; top up only the freed slots
  const pinned = (state.pinned ?? state.recent ?? []).filter((k) => byKey.has(k) && !read.includes(k)).slice(0, STACK_SIZE);
  const refill = shuffle(unread.filter((i) => !pinned.includes(i.key))).slice(0, STACK_SIZE - pinned.length);
  const keys = [...pinned, ...refill.map((i) => i.key)];
  await save(STATE_KEY, { read, pinned: keys, cycle });
  const cards = keys.map((k) => byKey.get(k)!);
  return { cards, progress: { read: read.length, total: items.length, cycle } };
}

/** Skipped today, as the header button's list. Starts empty on a new day. */
async function loadSkips(): Promise<{ date: string; keys: string[] }> {
  const today = todayIso();
  const s = await load<{ date: string; keys: string[] }>(SKIPS_KEY, { date: today, keys: [] });
  return s.date === today ? s : { date: today, keys: [] };
}

/** SKIP = not read yet: it stays pinned (back in the next popup) and waits in today's skipped list. */
export async function skip(key: string) {
  const items = await allItems();
  if (!items.some((i) => i.key === key)) throw new AppError(`Reminder ${key} not found`, 404);
  const s = await loadSkips();
  if (!s.keys.includes(key)) s.keys.push(key);
  await save(SKIPS_KEY, s);
  return { skipped: s.keys.length };
}

/** The cards skipped today that are still in the pinned stack (newest skip first): never more than 3. */
export async function skippedToday() {
  const [items, s, state] = await Promise.all([allItems(), loadSkips(), load<State>(STATE_KEY, EMPTY)]);
  const byKey = new Map(items.map((i) => [i.key, i]));
  const pinned = new Set(state.pinned ?? state.recent ?? []);
  return s.keys
    .slice()
    .reverse()
    .filter((k) => pinned.has(k))
    .map((k) => byKey.get(k))
    .filter((i): i is Reminder => !!i);
}

/** OK = read it: it leaves the pinned stack (a new card takes its slot next popup) and won't appear again until every item has been read. */
export async function markRead(key: string) {
  const items = await allItems();
  if (!items.some((i) => i.key === key)) throw new AppError(`Reminder ${key} not found`, 404);
  const loaded = await load<State>(STATE_KEY, EMPTY);
  const state: State = {
    read: loaded.read.includes(key) ? loaded.read : [...loaded.read, key],
    pinned: (loaded.pinned ?? loaded.recent ?? []).filter((k) => k !== key),
    cycle: loaded.cycle,
  };
  await save(STATE_KEY, state);
  const skips = await loadSkips();
  if (skips.keys.includes(key)) await save(SKIPS_KEY, { ...skips, keys: skips.keys.filter((k) => k !== key) });
  const read = items.filter((i) => state.read.includes(i.key)).length;
  return { read, total: items.length, cycle: state.cycle };
}

export async function listAll() {
  const [items, state] = await Promise.all([allItems(), load<State>(STATE_KEY, EMPTY)]);
  return { cycle: state.cycle, items: items.map((i) => ({ ...i, read: state.read.includes(i.key) })) };
}

/** Strip absolute localhost URLs in markdown text to relative paths. */
const stripLocalhost = (md: string) => md.replace(/https?:\/\/(?:localhost|127\.0\.0\.1):9121\b/g, "");

/** One-time migration: rewrite stored notes to remove absolute localhost URLs. */
export async function migrateNoteUrls(): Promise<number> {
  const notes = await load<Note[]>(NOTES_KEY, []);
  let changed = 0;
  const fixed = notes.map((n) => {
    const title = stripLocalhost(n.title);
    const bodyMd = stripLocalhost(n.bodyMd);
    if (title !== n.title || bodyMd !== n.bodyMd) changed++;
    return { ...n, title, bodyMd };
  });
  if (changed > 0) await save(NOTES_KEY, fixed);

  // Also fix ReviewCard.sourceMd and cue in the database
  const cards = await prisma.reviewCard.findMany({
    where: { OR: [{ sourceMd: { contains: "localhost:9121" } }, { cue: { contains: "localhost:9121" } }] },
    select: { code: true, sourceMd: true, cue: true },
  });
  for (const c of cards) {
    await prisma.reviewCard.update({
      where: { code: c.code },
      data: { sourceMd: stripLocalhost(c.sourceMd), cue: stripLocalhost(c.cue) },
    });
    changed++;
  }

  return changed;
}

export async function addNote(title: string, bodyMd: string) {
  const notes = await load<Note[]>(NOTES_KEY, []);
  const id = notes.reduce((m, n) => Math.max(m, n.id), 0) + 1;
  const note: Note = { id, title: stripLocalhost(title), bodyMd: stripLocalhost(bodyMd), createdAt: new Date().toISOString() };
  await save(NOTES_KEY, [...notes, note]);
  return { key: `note:${id}`, ...note };
}
