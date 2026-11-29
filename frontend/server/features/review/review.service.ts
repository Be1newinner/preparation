import { Prisma } from "@server/generated/prisma/client";
import { prisma } from "@server/lib/db";
import { AppError } from "@server/middlewares/errorHandler";
import { todayIso } from "@server/features/dsa/dsa.service";
import type { CreateCardDto, RecordResultDto, UpdateCardDto } from "./review.schema";

/** Leitner boxes: days until the next review after landing in each box. */
export const BOX_INTERVAL_DAYS: Record<number, number> = { 1: 1, 2: 3, 3: 7, 4: 14, 5: 30 };

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** ✅ → up one box (✅ in box 5 → retired); 🟡 / ❌ → box 1. Next due follows the new box. */
export function nextState(box: number, result: "correct" | "partial" | "missed", date: string) {
  if (result !== "correct") return { box: 1, nextDue: addDays(date, BOX_INTERVAL_DAYS[1]), retired: false };
  if (box >= 5) return { box: 5, nextDue: null, retired: true };
  return { box: box + 1, nextDue: addDays(date, BOX_INTERVAL_DAYS[box + 1]), retired: false };
}

const qNumber = (code: string) => Number(code.slice(1));

/** Most cards one day's deck holds; the daily rollover never fills a day past it. */
export const DAILY_DECK = 10;
const ROLLOVER_KEY = "review.last-rollover";

/**
 * Due cards don't pile up: once a day, every card whose due day passed without an answer
 * (box unchanged: not reviewed → no change) moves to the first day from today that still has
 * room in its deck, oldest due and lowest box first. So each day starts fresh with at most
 * DAILY_DECK cards instead of an ever-growing overdue list.
 */
export async function rollOver(today = todayIso()) {
  const marker = await prisma.appState.findUnique({ where: { key: ROLLOVER_KEY } });
  if (marker?.value === today) return 0;
  const [missed, upcoming] = await Promise.all([
    prisma.reviewCard.findMany({
      where: { retired: false, holdNote: null, nextDue: { lt: today } },
      select: { code: true, box: true, nextDue: true },
    }),
    prisma.reviewCard.groupBy({ by: ["nextDue"], where: { retired: false, holdNote: null, nextDue: { gte: today } }, _count: true }),
  ]);
  const load = new Map(upcoming.map((g) => [g.nextDue as string, g._count]));
  missed.sort((a, b) => a.nextDue!.localeCompare(b.nextDue!) || a.box - b.box || qNumber(a.code) - qNumber(b.code));
  const moves: { code: string; nextDue: string }[] = [];
  let day = today;
  for (const card of missed) {
    while ((load.get(day) ?? 0) >= DAILY_DECK) day = addDays(day, 1);
    load.set(day, (load.get(day) ?? 0) + 1);
    moves.push({ code: card.code, nextDue: day });
  }
  if (moves.length === 0) {
    await prisma.appState.upsert({
      where: { key: ROLLOVER_KEY },
      create: { key: ROLLOVER_KEY, value: today },
      update: { value: today },
    });
    return 0;
  }
  // One bulk UPDATE instead of N per-card queries, run outside a transaction so the
  // remote Postgres connection pool doesn't block on acquiring an interactive transaction.
  // This is safe: cards already moved have nextDue >= today and won't match again if re-run.
  await prisma.$executeRaw`
    UPDATE "ReviewCard" AS c
    SET "nextDue" = v."nextDue", "updatedAt" = NOW()
    FROM (VALUES ${Prisma.join(moves.map((m) => Prisma.sql`(${m.code}::text, ${m.nextDue}::text)`))}) AS v("code", "nextDue")
    WHERE c."code" = v."code"
  `;
  await prisma.appState.upsert({
    where: { key: ROLLOVER_KEY },
    create: { key: ROLLOVER_KEY, value: today },
    update: { value: today },
  });
  return moves.length;
}

let rolling: Promise<number> | null = null;
/** Runs today's rollover once; parallel requests at the day change share one run. */
export function ensureRolledOver() {
  rolling ??= rollOver().finally(() => (rolling = null));
  return rolling;
}

async function findCard(code: string) {
  const card = await prisma.reviewCard.findUnique({ where: { code } });
  if (!card) throw new AppError(`Review card ${code} not found`, 404);
  return card;
}

export async function listCards(filter: { due?: string; type?: string; includeRetired?: string }) {
  await ensureRolledOver();
  const cards = await prisma.reviewCard.findMany({
    where: {
      type: filter.type,
      retired: filter.includeRetired === "true" ? undefined : false,
      nextDue: filter.due ? { lte: filter.due } : undefined,
    },
  });
  // Due work first (oldest due, lowest box), then held cards
  return cards.sort(
    (a, b) =>
      (a.nextDue ?? "9999").localeCompare(b.nextDue ?? "9999") || a.box - b.box || qNumber(a.code) - qNumber(b.code)
  );
}

export async function getCard(code: string) {
  await ensureRolledOver();
  const card = await prisma.reviewCard.findUnique({
    where: { code },
    include: { results: { orderBy: { id: "desc" } } },
  });
  if (!card) throw new AppError(`Review card ${code} not found`, 404);
  return card;
}

/** Strip absolute localhost URLs in markdown text to relative paths. */
const stripLocalhost = (s: string) => s.replace(/https?:\/\/(?:localhost|127\.0\.0\.1):9121\b/g, "");

export async function createCard(dto: CreateCardDto) {
  let code = dto.code;
  if (!code) {
    const codes = await prisma.reviewCard.findMany({ select: { code: true } });
    code = `Q${Math.max(0, ...codes.map((c) => qNumber(c.code))) + 1}`;
  }
  if (await prisma.reviewCard.findUnique({ where: { code } })) throw new AppError(`Card ${code} already exists`, 409);
  const nextDue = dto.holdNote ? null : (dto.nextDue ?? addDays(todayIso(), 1));
  return prisma.reviewCard.create({ data: { ...dto, code, nextDue, cue: stripLocalhost(dto.cue), sourceMd: stripLocalhost(dto.sourceMd) } });
}

export async function updateCard(code: string, dto: UpdateCardDto) {
  await findCard(code);
  const data = { ...dto };
  if (data.cue) data.cue = stripLocalhost(data.cue);
  if (data.sourceMd) data.sourceMd = stripLocalhost(data.sourceMd);
  return prisma.reviewCard.update({ where: { code }, data });
}

/** Applies one answer to a card and keeps it in the history. */
export async function recordResult(code: string, dto: RecordResultDto) {
  await ensureRolledOver();
  const card = await findCard(code);
  const date = dto.date ?? todayIso();
  const next = nextState(card.box, dto.result, date);
  const [updated] = await prisma.$transaction([
    prisma.reviewCard.update({
      where: { code },
      data: { ...next, holdNote: null, lastResult: dto.result },
    }),
    prisma.reviewResult.create({
      data: { cardCode: code, date, result: dto.result, boxBefore: card.box, boxAfter: next.box, source: dto.source },
    }),
  ]);
  return updated;
}

// ─── App state (e.g. "review.last-processed-check-in") ───────────────────────

export async function getState(key: string) {
  const row = await prisma.appState.findUnique({ where: { key } });
  if (!row) throw new AppError(`No state "${key}"`, 404);
  return row;
}

export async function setState(key: string, value: string) {
  return prisma.appState.upsert({ where: { key }, create: { key, value }, update: { value } });
}

// ─── Markdown view (old review-queue.md shape, for read-only agents) ─────────

export async function queueMarkdown(): Promise<string> {
  const [cards, marker] = await Promise.all([
    listCards({ includeRetired: "true" }),
    prisma.appState.findUnique({ where: { key: "review.last-processed-check-in" } }),
  ]);
  const cell = (s: string | null) => (s ?? "—").replace(/\|/g, "\\|");
  const out = [
    "# Spaced Review Queue",
    "",
    "> Generated from the prep app's database (GET /api/v1/review/export.md). Do not edit: write through the API.",
    "",
    `**Last processed check-in:** ${marker?.value ?? "—"}`,
    "",
    "| Box | Next review after |",
    "|---|---|",
    ...Object.entries(BOX_INTERVAL_DAYS).map(([b, d]) => `| ${b} | ${d} day${d > 1 ? "s" : ""}${b === "5" ? " → Retired if correct" : ""} |`),
    "",
    "✅ → up one box · 🟡 / ❌ → box 1 · not reviewed → same box, rolls to the next day with room (max 10 a day)",
    "",
    "| ID | Recall cue (the question) | Type | Source | Box | Next due | Last result |",
    "|---|---|---|---|---|---|---|",
  ];
  const icon = { correct: "✅", partial: "🟡", missed: "❌" } as Record<string, string>;
  for (const c of cards.sort((a, b) => qNumber(a.code) - qNumber(b.code))) {
    const due = c.retired ? "Retired" : (c.nextDue ?? (c.holdNote ? `On hold ${c.holdNote}` : "—"));
    out.push(
      `| ${c.code} | ${cell(c.cue)} | ${c.type} | ${cell(c.sourceMd || null)} | ${c.box} | ${cell(due)} | ${c.lastResult ? icon[c.lastResult] : "—"} |`
    );
  }
  return out.join("\n") + "\n";
}
