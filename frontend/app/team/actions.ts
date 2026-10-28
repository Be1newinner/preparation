"use server";

import { revalidatePath } from "next/cache";
import { ApiError, post } from "@/lib/api";

/** The student's message to the nightly team ("VETO D<n>" undoes a decision tonight). */
export async function sendToTeam(text: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await post("/team/inbox", { text });
    revalidatePath("/team");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : "Something went wrong" };
  }
}
