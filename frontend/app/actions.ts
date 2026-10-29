"use server";

import { revalidatePath } from "next/cache";
import { api, ApiError, post, type ChatMessage, type ChatSummary } from "@/lib/api";
import { todayIso } from "@/lib/dates";

/** The "Ask Claude" panel's history: recent chats, and one chat's messages (null = gone). */
export async function listChats(): Promise<ChatSummary[]> {
  return api.chats().catch(() => []);
}

export async function loadChat(id: string): Promise<ChatMessage[] | null> {
  try {
    return (await api.chat(id)).messages;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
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
