"use server";

import { revalidatePath } from "next/cache";
import { api, ApiError, post, type ChatMessage, type ChatSummary, type ClaudeAccounts } from "@/lib/api";
import { todayIso } from "@/lib/dates";

/** The "Ask Claude" panel's history: the chats started on one page, and one chat's messages (null = gone). */
export async function listChats(page: string): Promise<ChatSummary[]> {
  return api.chats(page).catch(() => []);
}

export async function loadChat(id: string): Promise<ChatMessage[] | null> {
  try {
    return (await api.chat(id)).messages;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

/** The header's account menu: the Claude logins (null = backend down), and choosing one. */
export async function loadClaudeAccounts(): Promise<ClaudeAccounts | null> {
  return api.claudeAccounts().catch(() => null);
}

export async function chooseClaudeAccount(account: ClaudeAccounts["current"]): Promise<ClaudeAccounts> {
  return post<ClaudeAccounts>("/chat/account", { account });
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
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
  revalidatePath("/");
  return {};
}
