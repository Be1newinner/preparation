import { prisma } from "@/lib/db.js";
import { AppError } from "@/middlewares/errorHandler.js";
import { todayIso } from "@/features/dsa/dsa.service.js";
import { createDocument, meetingPresent, updateDocument } from "@/features/documents/documents.service.js";
import { readBody } from "@/features/documents/documents.store.js";
import { summaryFrom, titleFrom } from "@/features/documents/documents.kinds.js";
import type { CreateDecisionDto, CreateNeedDto, DecisionState, RejectedDto, UpdateDecisionDto, UpdateNeedDto } from "./team.schema.js";

/**
 * The nightly team's records (was interviews/team/). The student writes the inbox; the team
 * (through scripts/prep-api/team-write.sh) writes meetings, decisions, rejected proposals,
 * needs-you items and its memory; run.sh alone writes the nightly diffs and the running flag.
 */

/** Long-text team documents, kept at their old paths so links and history still resolve. */
export const TEAM_DOCS = {
  memory: "interviews/team/memory.md",
  notes: "interviews/team/decision-notes.md",
  readme: "interviews/team/README.md",
} as const;
export type TeamDoc = keyof typeof TEAM_DOCS;

const meetingPath = (date: string) => `interviews/team/meetings/${date}.md`;

// ─── Inbox ────────────────────────────────────────────────────────────────────

export const listInbox = () => prisma.teamInboxItem.findMany({ orderBy: { id: "asc" } });

export const addInbox = (text: string, date = todayIso()) => prisma.teamInboxItem.create({ data: { date, text } });

export async function handleInbox(id: number, date: string, response: string) {
  if (!(await prisma.teamInboxItem.findUnique({ where: { id } }))) throw new AppError(`Inbox item ${id} not found`, 404);
  return prisma.teamInboxItem.update({ where: { id }, data: { handledAt: date, response } });
}

// ─── Decisions ────────────────────────────────────────────────────────────────

/**
 * A decision's state from its status cell, when the team doesn't set `state` itself. Checked in
 * priority order, because a closed decision's verdict often still mentions "kept" or "unclear"
 * ("**Not Kept**, merged into D4", "**Unclear → closed as unmeasurable**"). Only the verdict is
 * read: the first bold phrase, else the first sentence (the rest of the cell talks about other D's).
 */
export function stateOf(status: string): DecisionState {
  const verdict = status.match(/\*\*(.+?)\*\*/)?.[1] ?? status.split(/\.\s/)[0];
  if (/vetoed/i.test(verdict)) return "vetoed";
  if (/reverted|didn.t help/i.test(verdict)) return "reverted";
  if (/closed|superseded|not kept|merged into|not met/i.test(verdict)) return "closed";
  if (/kept/i.test(verdict)) return "kept";
  if (/unclear/i.test(verdict)) return "unclear";
  return "active";
}

export const listDecisions = () => prisma.teamDecision.findMany({ orderBy: { number: "asc" } });

export async function createDecision(dto: CreateDecisionDto & { number?: number }) {
  const number = dto.number ?? ((await prisma.teamDecision.aggregate({ _max: { number: true } }))._max.number ?? 0) + 1;
  if (await prisma.teamDecision.findUnique({ where: { number } })) throw new AppError(`D${number} already exists`, 409);
  return prisma.teamDecision.create({ data: { ...dto, number, state: dto.state ?? stateOf(dto.status) } });
}

export async function updateDecision(number: number, dto: UpdateDecisionDto) {
  if (!(await prisma.teamDecision.findUnique({ where: { number } }))) throw new AppError(`D${number} not found`, 404);
  // An explicit state wins; a new status without one re-derives it
  const state = dto.state ?? (dto.status ? stateOf(dto.status) : undefined);
  return prisma.teamDecision.update({ where: { number }, data: { ...dto, state } });
}

export const listRejected = () => prisma.teamRejected.findMany({ orderBy: [{ date: "desc" }, { id: "asc" }] });
export const addRejected = (dto: RejectedDto) => prisma.teamRejected.create({ data: dto });

// ─── Needs you ────────────────────────────────────────────────────────────────

export const listNeeds = () => prisma.teamNeed.findMany({ orderBy: { id: "asc" } });
export const addNeed = (dto: CreateNeedDto) => prisma.teamNeed.create({ data: { ...dto, open: !/resolved|done/i.test(dto.status) } });

export async function updateNeed(id: number, dto: UpdateNeedDto) {
  if (!(await prisma.teamNeed.findUnique({ where: { id } }))) throw new AppError(`Needs-you item ${id} not found`, 404);
  return prisma.teamNeed.update({ where: { id }, data: dto });
}

// ─── Meetings and team documents (markdown) ───────────────────────────────────

export const listMeetings = () =>
  prisma.document.findMany({
    where: { kind: "team-meeting" },
    orderBy: { date: "desc" },
    select: { id: true, date: true, title: true, summary: true, teamMeeting: true },
  });

export async function meetingMarkdown(date: string) {
  const doc = await prisma.document.findFirst({ where: { kind: "team-meeting", date } });
  if (!doc) throw new AppError(`No team meeting for ${date}`, 404);
  return readBody(doc.contentPath);
}

/** Saves the meeting notes for `date` (replaces them); the database owns them. */
export async function saveMeeting(date: string, markdown: string) {
  const fields = { title: titleFrom(markdown, `${date}.md`), summary: summaryFrom(markdown), teamMeeting: { present: meetingPresent(markdown) } };
  const existing = await prisma.document.findFirst({ where: { kind: "team-meeting", date } });
  const doc = existing
    ? await updateDocument(existing.id, { ...fields, content: markdown })
    : await createDocument({ ...fields, kind: "team-meeting", format: "md", date, content: markdown, sourcePath: meetingPath(date) });
  await prisma.document.update({ where: { id: doc.id }, data: { synced: false } });
  return doc;
}

/** Adds a section at the end (run.sh's ⚠️ Guard notes); starts an "incomplete" note if there is none. */
export async function appendMeeting(date: string, markdown: string) {
  const current = await meetingMarkdown(date).catch(() => `# Team meeting ${date} (incomplete)\n`);
  return saveMeeting(date, `${current.trimEnd()}\n\n${markdown.trim()}\n`);
}

export async function teamDocMarkdown(name: TeamDoc) {
  const doc = await prisma.document.findUnique({ where: { sourcePath: TEAM_DOCS[name] } });
  if (!doc) throw new AppError(`No team ${name} yet`, 404);
  return readBody(doc.contentPath);
}

/** Replaces a team document (the team's memory, or the decision notes). */
export async function saveTeamDoc(name: TeamDoc, markdown: string) {
  const sourcePath = TEAM_DOCS[name];
  const fields = { title: titleFrom(markdown, sourcePath), summary: summaryFrom(markdown) };
  const existing = await prisma.document.findUnique({ where: { sourcePath } });
  const doc = existing
    ? await updateDocument(existing.id, { ...fields, content: markdown })
    : await createDocument({ ...fields, kind: "team", format: "md", content: markdown, sourcePath });
  await prisma.document.update({ where: { id: doc.id }, data: { synced: false } });
  return doc;
}

// ─── Nightly diffs and the running flag (run.sh only) ─────────────────────────

export const listChanges = () => prisma.teamChange.findMany({ orderBy: { date: "desc" }, select: { date: true, updatedAt: true } });

export async function changeDiff(date: string) {
  const row = await prisma.teamChange.findUnique({ where: { date } });
  if (!row) throw new AppError(`No diff for ${date}`, 404);
  return row.diff;
}

export const saveChange = (date: string, diff: string) =>
  prisma.teamChange.upsert({ where: { date }, create: { date, diff }, update: { diff } });

const RUNNING_KEY = "team.running";
const STALE_MS = 2 * 60 * 60 * 1000; // a flag left by a crashed run stops counting after 2 h

/** While the team runs, /day-review waits so a check-in is never mixed with team edits. */
export async function teamStatus() {
  const row = await prisma.appState.findUnique({ where: { key: RUNNING_KEY } });
  const since = row?.value ? new Date(row.value) : null;
  const running = Boolean(since && Date.now() - since.getTime() < STALE_MS);
  return { running, since: running ? row!.value : null };
}

export async function setTeamStatus(running: boolean) {
  if (running) {
    const value = new Date().toISOString();
    await prisma.appState.upsert({ where: { key: RUNNING_KEY }, create: { key: RUNNING_KEY, value }, update: { value } });
  } else {
    await prisma.appState.deleteMany({ where: { key: RUNNING_KEY } });
  }
  return teamStatus();
}

// ─── Markdown views (the old files' shape, for agents and the team lead) ───────

const cell = (s: string) => s.replace(/\r?\n/g, " ").replace(/\|/g, "\\|");
const row = (cells: string[]) => `| ${cells.map(cell).join(" | ")} |`;

export async function decisionsMarkdown() {
  const [decisions, rejected] = await Promise.all([listDecisions(), listRejected()]);
  return [
    "# Team Decisions",
    "",
    "Status: **Active** (experiment running) → **Kept** ✅ · **Reverted** ❌ · **Vetoed** (by you) · **Unclear** ⚠️ (re-checked +7 days, max twice)",
    "",
    "| ID | Date | Decision | Proposed by | Evidence | Files changed | Signal | Check by | Status / verdict |",
    "|---|---|---|---|---|---|---|---|---|",
    ...decisions.map((d) =>
      row([`D${d.number}`, d.date, d.decision, d.proposedBy, d.evidence, d.filesChanged, d.signal, d.checkBy, d.status])
    ),
    "",
    "## Rejected proposals (may come back with new evidence)",
    "",
    "| Date | Proposal | By | Why not |",
    "|---|---|---|---|",
    ...rejected.map((r) => row([r.date, r.proposal, r.by, r.whyNot])),
  ].join("\n");
}

export async function inboxMarkdown() {
  const items = await listInbox();
  return [
    "# Inbox (the student → the team)",
    "",
    "Newest at the bottom. Unhandled items have no → line. Mark one handled with",
    "`team-write.sh POST /team/inbox/<id>/handled` `{ \"date\", \"response\" }`.",
    "",
    ...items.map((i) => `- [#${i.id}] ${i.date}: ${i.text}${i.handledAt ? `\n  → handled ${i.handledAt}: ${i.response}` : ""}`),
  ].join("\n");
}

export async function needsMarkdown() {
  const needs = await listNeeds();
  return [
    "# Needs You",
    "",
    "| # | Date | What | Why | Status |",
    "|---|---|---|---|---|",
    ...needs.map((n) => row([String(n.id), n.date, n.what, n.why, n.status])),
  ].join("\n");
}

/** Everything the team needs, in one file: the lead reads it and passes members the parts they need. */
export async function teamExport() {
  const [inbox, decisions, needs, memory, notes, meetings] = await Promise.all([
    inboxMarkdown(),
    decisionsMarkdown(),
    needsMarkdown(),
    teamDocMarkdown("memory").catch(() => "# Team memory\n\n(empty)"),
    teamDocMarkdown("notes").catch(() => ""),
    listMeetings(),
  ]);
  const last = meetings[0]?.date ? await meetingMarkdown(meetings[0].date) : "(no meetings yet)";
  return [
    "<!-- Generated from the prep app (team records). Do not edit: write through scripts/prep-api/team-write.sh. -->",
    inbox,
    memory,
    decisions,
    notes,
    needs,
    `# Last meeting (${meetings[0]?.date ?? "none"})\n\n${last}`,
  ]
    .filter(Boolean)
    .join("\n\n---\n\n");
}
