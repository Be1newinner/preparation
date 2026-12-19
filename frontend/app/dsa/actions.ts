"use server";

import { revalidatePath } from "next/cache";
import { ApiError, post } from "@/lib/api";

/** The student opened a problem's approved solution before clearing it: record that they asked for it. */
export async function markSolutionShown(lcNumber: number): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await post(`/dsa/problems/${lcNumber}/solution/shown`);
    revalidatePath(`/dsa/${lcNumber}`);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : "Something went wrong" };
  }
}
