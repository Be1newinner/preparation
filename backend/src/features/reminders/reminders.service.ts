import { prisma } from "@/lib/db.js";
import { AppError } from "@/middlewares/errorHandler.js";

/**
 * Reminder stack: the popup that shows learnings (DSA, LLD, HLD) and free notes (terms, facts)
 * at random on every page. An item is shown until the student presses OK ("I read it");
 * SKIP leaves it unread so it can come back. Once every item is read, a new cycle starts.
 * State lives in AppState (no table): `reminders.state` and `reminders.notes`.
 */

const STATE_KEY = "reminders.state";
const NOTES_KEY = "reminders.notes";
const STACK_SIZE = 3;

export type ReminderKind = "dsa" | "lld" | "hld" | "note";
export interface Reminder {
  key: string; // dsa:17 | lld:4 | hld:1 | note:2
  kind: ReminderKind;
  title: string;
  bodyMd: string;
}
interface State {
  read: string[];
  recent: string[]; // last batch shown, avoided in the next one when other items exist
  cycle: number;
}
interface Note {
  id: number;
  title: string;
  bodyMd: string;
  createdAt: string;
}

const EMPTY: State = { read: [], recent: [], cycle: 1 };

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

async function allItems(): Promise<Reminder[]> {
  const [dsa, design, notes] = await Promise.all([
    prisma.dsaLearning.findMany({ orderBy: { number: "asc" } }),
    prisma.designLearning.findMany({ orderBy: [{ kind: "asc" }, { number: "asc" }] }),
    load<Note[]>(NOTES_KEY, []),
  ]);
  return [
    ...dsa.map((l): Reminder => ({ key: `dsa:${l.number}`, kind: "dsa", title: `DSA §${l.number}: ${l.title}`, bodyMd: l.bodyMd })),
    ...design.map(
      (l): Reminder => ({
        key: `${l.kind}:${l.number}`,
        kind: l.kind as ReminderKind,
        title: `${l.kind.toUpperCase()} §${l.number}`,
        bodyMd: `**Mistake.** ${l.mistake}\n\n**Seen in.** ${l.seenIn}\n\n**Rule.** ${l.rule}`,
      })
    ),
    ...notes.map((n): Reminder => ({ key: `note:${n.id}`, kind: "note", title: n.title, bodyMd: n.bodyMd })),
  ];
}

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Up to 3 distinct unread items, random. Starts a new cycle when everything has been read. */
export async function nextStack() {
  const items = await allItems();
  const exists = new Set(items.map((i) => i.key));
  const state = await load<State>(STATE_KEY, EMPTY);
  let read = state.read.filter((k) => exists.has(k));
  let cycle = state.cycle;
  let unread = items.filter((i) => !read.includes(i.key));
  if (items.length > 0 && unread.length === 0) {
    read = [];
    cycle += 1;
    unread = items;
  }
  // prefer items not in the last batch; top up from the rest if fewer than 3 are left
  const fresh = unread.filter((i) => !state.recent.includes(i.key));
  const stale = unread.filter((i) => state.recent.includes(i.key));
  const cards = [...shuffle(fresh), ...shuffle(stale)].slice(0, STACK_SIZE);
  await save(STATE_KEY, { read, recent: cards.map((c) => c.key), cycle });
  return { cards, progress: { read: read.length, total: items.length, cycle } };
}

/** OK = read it: it won't appear again until every item has been read. */
export async function markRead(key: string) {
  const items = await allItems();
  if (!items.some((i) => i.key === key)) throw new AppError(`Reminder ${key} not found`, 404);
  const state = await load<State>(STATE_KEY, EMPTY);
  if (!state.read.includes(key)) state.read.push(key);
  await save(STATE_KEY, state);
  const read = items.filter((i) => state.read.includes(i.key)).length;
  return { read, total: items.length, cycle: state.cycle };
}

export async function listAll() {
  const [items, state] = await Promise.all([allItems(), load<State>(STATE_KEY, EMPTY)]);
  return { cycle: state.cycle, items: items.map((i) => ({ ...i, read: state.read.includes(i.key) })) };
}

export async function addNote(title: string, bodyMd: string) {
  const notes = await load<Note[]>(NOTES_KEY, []);
  const id = notes.reduce((m, n) => Math.max(m, n.id), 0) + 1;
  const note: Note = { id, title, bodyMd, createdAt: new Date().toISOString() };
  await save(NOTES_KEY, [...notes, note]);
  return { key: `note:${id}`, ...note };
}
