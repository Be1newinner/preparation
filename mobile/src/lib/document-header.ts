import type { CheckIn, DocumentRow, LessonRow } from "@/api/types";
import { badge, escapeHtml } from "@/components/markdown/document-html";

/** Display names for document kinds (frontend/lib/kinds.ts). */
export const KIND_LABELS: Record<string, string> = {
  lesson: "Daily lessons",
  story: "SD stories",
  "system-design": "System design",
  "dsa-plan": "DSA plan",
  plan: "12-week plan",
  program: "Program rules",
  "team-meeting": "Team meetings",
  team: "Team records",
  research: "Research",
  lld: "LLD / machine coding",
  "job-search": "Job search",
  self: "Self study",
  note: "Notes",
};

/** Where a kind's list lives in the app. */
export const kindRoute = (kind: string) =>
  kind === "lesson" ? "/lessons" : kind === "team" || kind === "team-meeting" ? "/team" : `/library/${encodeURIComponent(kind)}`;

const storyStatus = (s: NonNullable<DocumentRow["story"]>["status"]) =>
  s === "passed" ? "Passed" : s === "written" ? "Written" : "Not written";

const GRADE = { correct: "Correct:", partial: "Partial:", missed: "Missed:" } as const;
const TASK_TONE = { done: "success", partly: "warning", skipped: "neutral" } as const;

/** The evening check-in shown above a lesson (DocumentView's CheckInCard). */
export function checkInHtml(c: CheckIn): string {
  const confidence = (
    [
      ["DSA", c.confidenceDsa],
      ["SD 1", c.confidenceSd1],
      ["SD 2", c.confidenceSd2],
      ["Main", c.confidenceMain],
      ["LLD", c.confidenceLld],
    ] as const
  ).filter(([, v]) => v !== null);
  const notes = (
    [
      ["What confused me", c.confused],
      ["The one thing I'll remember", c.remembered],
      ["Tomorrow should", c.tomorrow],
    ] as const
  ).filter(([, v]) => v);
  const badges = [
    c.energy !== null ? badge(`Energy ${c.energy}/5`) : "",
    c.load ? badge(`Load: ${c.load}`) : "",
    c.quizScore ? badge(`Quiz ${c.quizScore}`) : "",
    ...confidence.map(([label, v]) => badge(`${label} confidence ${v}/5`)),
  ].join("");
  const tasks = c.tasks.map((t) => badge(`${t.task}: ${t.status}`, TASK_TONE[t.status] ?? "neutral")).join("");
  const answers = c.answers
    .map(
      (a) =>
        `<li>${escapeHtml(`${GRADE[a.grade] ?? ""} ${a.question}`)}${a.cardCode ? ` <span class="muted">(${escapeHtml(a.cardCode)})</span>` : ""}${a.note ? ` <span class="muted">· ${escapeHtml(a.note)}</span>` : ""}</li>`,
    )
    .join("");
  return `<div class="card"><h3>Check-in</h3>
${badges ? `<div class="badges">${badges}</div>` : ""}
${tasks ? `<div class="badges">${tasks}</div>` : ""}
${answers ? `<ol>${answers}</ol>` : ""}
${notes.map(([label, v]) => `<p><span class="muted">${escapeHtml(label)}:</span> ${escapeHtml(v ?? "")}</p>`).join("")}
</div>`;
}

/** The badges above a document (lesson number, story status, …) and the check-in, as HTML. */
export function documentHeaderHtml(doc: DocumentRow, checkIn?: CheckIn | null): string {
  const b: string[] = [badge(KIND_LABELS[doc.kind] ?? doc.kind)];
  if (doc.lesson) {
    b.push(
      badge(
        `Lesson ${doc.lesson.number}${doc.lesson.week ? ` · Week ${doc.lesson.week}` : ""}${doc.lesson.day ? ` · Day ${doc.lesson.day}` : ""}`,
      ),
    );
    // Read state lives in the bar under the lesson: a header that changed on "Mark as read"
    // would reload the page and lose the reading position
  }
  if (doc.story) {
    if (doc.story.number) b.push(badge(`Story #${doc.story.number}`));
    b.push(badge(storyStatus(doc.story.status), doc.story.status === "passed" ? "success" : "warning"));
    b.push(badge(`Shown ${doc.story.shownCount}×`));
  }
  if (doc.teamMeeting?.present) b.push(badge(`Present: ${doc.teamMeeting.present}`));
  if (!doc.lesson) b.push(badge(`updated ${doc.updatedAt.slice(0, 10)}`));
  return `<div class="badges">${b.join("")}</div>${checkIn ? checkInHtml(checkIn) : ""}`;
}

/** The lessons before and after one (the list is newest first). */
export function neighbours(lessons: Pick<LessonRow, "id" | "date" | "topic">[], id: string) {
  const i = lessons.findIndex((l) => l.id === id);
  if (i < 0) return { prev: null, next: null };
  const around = (l: Pick<LessonRow, "id" | "date" | "topic"> | undefined) =>
    l ? { id: l.id, label: `${l.date ?? ""} · ${l.topic}`.slice(0, 60) } : null;
  return { prev: around(lessons[i + 1]), next: around(lessons[i - 1]) };
}
