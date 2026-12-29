/** Calendar-day helpers. Dates are "YYYY-MM-DD" strings in local time, like the API's. */

export const todayIso = () => new Date().toLocaleDateString("en-CA");

/** Whole days from `a` to `b` (positive when b is later). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** "today", "1 day overdue", "in 3 days" for a due date. */
export function dueLabel(due: string, today = todayIso()): string {
  const d = daysBetween(today, due);
  if (d === 0) return "due today";
  if (d < 0) return `${-d} day${d === -1 ? "" : "s"} overdue`;
  return `in ${d} day${d === 1 ? "" : "s"}`;
}

/** "Wed 28 Oct" */
export const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

/** Interviews start around April 2027 (CLAUDE.md). */
export const INTERVIEW_TARGET = "2027-04-01";

/** "2026-10-28" + 1 → "2026-10-29" */
export const addDays = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** "26-12-28 21:05": an ISO timestamp in Indian time (UTC+5:30, no DST), whatever the server's or device's zone. */
export const istStamp = (iso: string) =>
  new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(2, 16).replace("T", " ");
