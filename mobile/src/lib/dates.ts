/** Calendar-day helpers. Dates are "YYYY-MM-DD" strings in local time, like the API's. */

const pad = (n: number) => String(n).padStart(2, "0");

/** Today's local date. Built from the date parts so it doesn't depend on the device's locale data. */
export function todayIso(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Whole days from `a` to `b` (positive when b is later). */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** "due today", "1 day overdue", "in 3 days" for a due date. */
export function dueLabel(due: string, today = todayIso()): string {
  const d = daysBetween(today, due);
  if (d === 0) return "due today";
  if (d < 0) return `${-d} day${d === -1 ? "" : "s"} overdue`;
  return `in ${d} day${d === 1 ? "" : "s"}`;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Wed, 28 Oct" (written by hand: Hermes ships without full Intl locale data on some builds). */
export function shortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const date = new Date(Date.UTC(y, m - 1, d));
  return `${WEEKDAYS[date.getUTCDay()]}, ${d} ${MONTHS[m - 1]}`;
}

/** Interviews start around April 2027 (CLAUDE.md). */
export const INTERVIEW_TARGET = "2027-04-01";

/** "2026-10-28" + 1 → "2026-10-29" */
export const addDays = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** "Wed, 28 Oct, 23:00" for an ISO timestamp, in the device's time zone. */
export function dateTime(iso: string | null): string {
  if (!iso) return "—";
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return "—";
  return `${shortDate(todayIso(t))}, ${pad(t.getHours())}:${pad(t.getMinutes())}`;
}

/** "in 47 min", "3 h ago" */
export function relative(iso: string | null, now = Date.now()): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "";
  const min = Math.round((ms - now) / 60_000);
  const abs = Math.abs(min);
  const span = abs < 60 ? `${abs} min` : abs < 48 * 60 ? `${Math.round(abs / 60)} h` : `${Math.round(abs / 1440)} days`;
  return min >= 0 ? `in ${span}` : `${span} ago`;
}

/** "26-12-28 21:05": an ISO timestamp in Indian time (UTC+5:30, no DST), whatever the server's or device's zone. */
export const istStamp = (iso: string) =>
  new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(2, 16).replace("T", " ");
