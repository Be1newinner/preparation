/**
 * One-time cut-over: the database becomes the owner of the nightly team's records
 * (was interviews/team/). Re-runnable while the folder exists: it clears the team tables
 * and imports again.
 *
 *   inbox.md            → TeamInboxItem (text + "→ handled" note)
 *   decisions.md        → TeamDecision (the D-table), TeamRejected, the other sections → notes document
 *   needs-you.md        → TeamNeed
 *   meetings/<date>.md  → team-meeting documents (database-owned)
 *   memory.md, README.md → team documents (database-owned)
 *   changes/<date>.diff → TeamChange
 *
 * Then it checks the import against the files and exits 1 on any mismatch.
 *
 *   pnpm db:cutover-team
 */
import "dotenv/config";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "@server/lib/db";
import * as team from "@server/features/team/team.service";

const DIR = path.resolve(process.cwd(), "../interviews/team");
if (!existsSync(DIR)) {
  console.error("interviews/team is gone: the cut-over already ran.");
  process.exit(1);
}
const read = (f: string) => readFileSync(path.join(DIR, f), "utf8");
const problems: string[] = [];

/** "| a | b |" → ["a", "b"]; the team's cells never contain a bare "|" (checked by column count). */
const cells = (line: string) => line.trim().slice(1, -1).split("|").map((c) => c.trim());

// ─── Inbox ────────────────────────────────────────────────────────────────────
type Item = { date: string; text: string; handledAt?: string; response?: string };
const items: Item[] = [];
const inbox = read("inbox.md");
for (const line of inbox.slice(inbox.indexOf("\n---")).split("\n")) {
  const start = line.match(/^- (\d{4}-\d{2}-\d{2}):\s*(.*)$/);
  const handled = line.match(/^\s+→ handled (\d{4}-\d{2}-\d{2}):\s*(.*)$/);
  const last = items[items.length - 1];
  if (start) items.push({ date: start[1], text: start[2] });
  else if (handled && last) Object.assign(last, { handledAt: handled[1], response: handled[2] });
  else if (/^\s+\S/.test(line) && last) {
    if (last.response !== undefined) last.response += `\n${line.trim()}`;
    else last.text += `\n${line.trim()}`;
  } else if (line.trim() && !/^---$/.test(line.trim())) problems.push(`inbox: unparsed line: ${line.slice(0, 80)}`);
}

// ─── Decisions, rejected proposals, notes ─────────────────────────────────────
const decisionsMd = read("decisions.md");
const lines = decisionsMd.split("\n");
const decisionRows = lines.filter((l) => /^\| D\d+ \|/.test(l)).map(cells);
const rejectedStart = lines.findIndex((l) => /^## Rejected proposals/.test(l));
const rejectedRows = lines
  .slice(rejectedStart)
  .filter((l) => /^\| \d{4}-\d{2}-\d{2} \|/.test(l))
  .map(cells);
for (const r of decisionRows) if (r.length !== 9) problems.push(`decisions: ${r[0]} has ${r.length} columns`);
for (const r of rejectedRows) if (r.length !== 4) problems.push(`rejected: a ${r[0]} row has ${r.length} columns`);

// Notes: every "## " section except the rejected table (the D-table sits before the first one)
const sections = decisionsMd.split(/^(?=## )/m).slice(1);
const notes = sections.filter((s) => !/^## Rejected proposals/.test(s));
const notesMd = `# Team decision notes\n\nVerdict guides and notes kept with the decisions (was the end of decisions.md).\n\n${notes.join("").trim()}\n`;

// ─── Needs you ────────────────────────────────────────────────────────────────
const needRows = read("needs-you.md")
  .split("\n")
  .filter((l) => /^\| \d{4}-\d{2}-\d{2} \|/.test(l))
  .map(cells);
for (const r of needRows) if (r.length !== 4) problems.push(`needs-you: a ${r[0]} row has ${r.length} columns`);

if (problems.length) {
  console.error(`Parse problems, nothing imported:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}

// ─── Import (clean slate for the tables, so a re-run doesn't duplicate) ───────
await prisma.$transaction([
  prisma.teamInboxItem.deleteMany(),
  prisma.teamDecision.deleteMany(),
  prisma.teamRejected.deleteMany(),
  prisma.teamNeed.deleteMany(),
]);
for (const i of items) {
  const row = await team.addInbox(i.text, i.date);
  if (i.handledAt) await team.handleInbox(row.id, i.handledAt, i.response ?? "");
}
for (const [id, date, decision, proposedBy, evidence, filesChanged, signal, checkBy, status] of decisionRows) {
  await team.createDecision({ number: Number(id.slice(1)), date, decision, proposedBy, evidence, filesChanged, signal, checkBy, status });
}
for (const [date, proposal, by, whyNot] of rejectedRows) await team.addRejected({ date, proposal, by, whyNot });
for (const [date, what, why, status] of needRows) await team.addNeed({ date, what, why, status });

await team.saveTeamDoc("notes", notesMd);
await team.saveTeamDoc("memory", read("memory.md"));
await team.saveTeamDoc("readme", read("README.md"));

const meetingFiles = readdirSync(path.join(DIR, "meetings")).filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort();
for (const f of meetingFiles) await team.saveMeeting(f.slice(0, 10), read(`meetings/${f}`));
const diffFiles = existsSync(path.join(DIR, "changes"))
  ? readdirSync(path.join(DIR, "changes")).filter((f) => /^\d{4}-\d{2}-\d{2}\.diff$/.test(f))
  : [];
for (const f of diffFiles) await team.saveChange(f.slice(0, 10), read(`changes/${f}`));

// ─── Verify against the files ─────────────────────────────────────────────────
const mismatch: string[] = [];
const decisions = await team.listDecisions();
decisionRows.forEach((r, i) => {
  const d = decisions[i];
  const back = d && [`D${d.number}`, d.date, d.decision, d.proposedBy, d.evidence, d.filesChanged, d.signal, d.checkBy, d.status];
  if (!back || back.some((c, j) => c !== r[j])) mismatch.push(`decision ${r[0]}`);
});
if ((await team.listRejected()).length !== rejectedRows.length) mismatch.push("rejected count");
if ((await team.listNeeds()).length !== needRows.length) mismatch.push("needs count");
const inboxBack = await team.listInbox();
items.forEach((it, i) => {
  const b = inboxBack[i];
  if (!b || b.text !== it.text || b.date !== it.date || (b.handledAt ?? undefined) !== it.handledAt) mismatch.push(`inbox item ${i + 1}`);
});
for (const f of meetingFiles) if ((await team.meetingMarkdown(f.slice(0, 10))) !== read(`meetings/${f}`)) mismatch.push(`meeting ${f}`);
if ((await team.teamDocMarkdown("memory")) !== read("memory.md")) mismatch.push("memory.md");
for (const f of diffFiles) if ((await team.changeDiff(f.slice(0, 10))) !== read(`changes/${f}`)) mismatch.push(`diff ${f}`);

const states = decisions.reduce<Record<string, number>>((acc, d) => ({ ...acc, [d.state]: (acc[d.state] ?? 0) + 1 }), {});
const needs = await team.listNeeds();
console.log(
  [
    `Inbox: ${items.length} items (${items.filter((i) => !i.handledAt).length} not handled yet)`,
    `Decisions: ${decisions.length} (${Object.entries(states).map(([s, n]) => `${n} ${s}`).join(", ")})`,
    `Rejected proposals: ${rejectedRows.length} · Needs you: ${needs.length} (${needs.filter((n) => n.open).length} open)`,
    `Notes sections: ${notes.length} · Meetings: ${meetingFiles.length} · Diffs: ${diffFiles.length}`,
    mismatch.length ? `MISMATCH (do not delete the folder): ${mismatch.join(", ")}` : "Everything matches the files.",
  ].join("\n")
);
await prisma.$disconnect();
process.exit(mismatch.length ? 1 : 0);
