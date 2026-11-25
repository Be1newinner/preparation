"use server";

import { post } from "@/lib/api";
import { API_URL, apiHeaders } from "@/lib/api-base";

export type ReminderCard = { key: string; kind: "dsa" | "lld" | "hld" | "fsd" | "note"; title: string; quick: string; bodyMd: string };
export type ReminderProgress = { read: number; total: number; cycle: number };

/** Up to 3 random unread learnings for the popup stack. Empty when the backend is down. */
export async function fetchReminderStack(): Promise<{ cards: ReminderCard[]; progress: ReminderProgress } | null> {
  try {
    const res = await fetch(`${API_URL}/reminders/next`, { headers: apiHeaders(), cache: "no-store" });
    const body = await res.json();
    return body?.success ? body.data : null;
  } catch {
    return null;
  }
}

/** SKIP pressed: the card waits in today's skipped list (the header button). */
export async function skipReminder(key: string): Promise<void> {
  try {
    await post("/reminders/skip", { key });
  } catch {
    // the stack keeps working; the header list just won't show this one
  }
}

/** The cards skipped today and not read since. */
export async function fetchSkippedToday(): Promise<ReminderCard[]> {
  try {
    const res = await fetch(`${API_URL}/reminders/skipped`, { headers: apiHeaders(), cache: "no-store" });
    const body = await res.json();
    return body?.success ? body.data : [];
  } catch {
    return [];
  }
}

/** OK pressed: this learning is read until every other one has been read too. */
export async function markReminderRead(key: string): Promise<ReminderProgress | null> {
  try {
    return await post<ReminderProgress>("/reminders/read", { key });
  } catch {
    return null;
  }
}
