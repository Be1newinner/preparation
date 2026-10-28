"use server";

import { revalidatePath } from "next/cache";
import { post } from "@/lib/api";
import { todayIso } from "@/lib/dates";

/** The lesson's "Mark as read" button: read today, or back to unread. */
export async function setLessonRead(id: string, read: boolean) {
  await post(`/documents/${encodeURIComponent(id)}/read`, { readAt: read ? todayIso() : null });
  revalidatePath("/");
  revalidatePath(`/doc/${id}`);
}
