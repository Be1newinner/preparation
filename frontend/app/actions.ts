"use server";

import { revalidatePath } from "next/cache";
import { api, ApiError, patch, post, type ChatMessage, type ChatSummary, type ClaudeAccounts } from "@/lib/api";
import { todayIso } from "@/lib/dates";

/** The "Ask Lara" panel's history: the chats started on one page, and one chat's messages (null = gone). */
export async function listChats(page: string): Promise<ChatSummary[]> {
  return api.chats(page).catch(() => []);
}

export interface LoadedChat {
  messages: ChatMessage[];
  annotation: { id: string; scopeKey: string; quote: string } | null;
}

export async function loadChat(id: string): Promise<LoadedChat | null> {
  try {
    const s = await api.chat(id);
    return { messages: s.messages, annotation: s.annotation ?? null };
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/** The header's Claude menu: mode + CLI logins (null = backend down), choosing a login or a mode. */
export async function loadClaudeAccounts(): Promise<ClaudeAccounts | null> {
  return api.claudeAccounts().catch(() => null);
}

export async function chooseClaudeAccount(account: ClaudeAccounts["current"]): Promise<ClaudeAccounts> {
  return post<ClaudeAccounts>("/chat/account", { account });
}

/** The API refuses a mode this machine can't run (no CLI, or no ANTHROPIC_API_KEY); its message is returned. */
export async function chooseClaudeMode(mode: ClaudeAccounts["mode"]): Promise<{ data: ClaudeAccounts } | { error: string }> {
  try {
    return { data: await post<ClaudeAccounts>("/chat/mode", { mode }) };
  } catch (e) {
    return { error: e instanceof ApiError ? e.message : "Couldn't switch. Is the app running?" };
  }
}

/** After Claude recorded something, the pages behind the panel show it. */
export async function refreshPages() {
  revalidatePath("/", "layout");
}

/** The lesson's "Mark as read" button: read today, or back to unread. */
export async function setLessonRead(id: string, read: boolean) {
  await post(`/documents/${encodeURIComponent(id)}/read`, { readAt: read ? todayIso() : null });
  revalidatePath("/");
  revalidatePath(`/doc/${id}`);
}

/** Today page: once the current set of DSA problems is solved, add the next plan day's set. */
export async function pullNextDayProblems(lessonId: string): Promise<{ error?: string }> {
  try {
    await post(`/documents/${encodeURIComponent(lessonId)}/next-problems`);
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    revalidatePath("/"); // refused because another tab already added the set: show it
    return { error: e.message };
  }
  revalidatePath("/");
  return {};
}

/** What a time belongs to: a DSA problem (LC number or id), a design plan item, or a story. */
export type TimedItem = { kind: "dsa"; ref: string } | { kind: "lld"; number: number } | { kind: "story"; number: number };

/** How long the last successful solve took, typed in on the problem's page. */
export async function saveTimeTaken(item: TimedItem, minutes: number): Promise<{ error?: string }> {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) return { error: "Enter whole minutes, 1 to 1440." };
  const path =
    item.kind === "dsa"
      ? `/dsa/problems/${encodeURIComponent(item.ref)}`
      : item.kind === "lld"
        ? `/design/lld/problems/${item.number}`
        : `/stories/${item.number}`;
  try {
    await patch(path, { timeTakenMinutes: minutes });
  } catch (e) {
    return { error: e instanceof ApiError ? e.message : "Couldn't save the time." };
  }
  revalidatePath("/", "layout");
  return {};
}
