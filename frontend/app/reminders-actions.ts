"use server";

import { post } from "@/lib/api";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:9120/api/v1";

export type ReminderCard = { key: string; kind: "dsa" | "lld" | "hld" | "note"; title: string; quick: string; bodyMd: string };
export type ReminderProgress = { read: number; total: number; cycle: number };

/** Up to 3 random unread learnings for the popup stack. Empty when the backend is down. */
export async function fetchReminderStack(): Promise<{ cards: ReminderCard[]; progress: ReminderProgress } | null> {
  try {
    const res = await fetch(`${API_URL}/reminders/next`, { cache: "no-store" });
    const body = await res.json();
    return body?.success ? body.data : null;
  } catch {
    return null;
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
