"use server";

import { revalidatePath } from "next/cache";
import { ApiError, patch, post } from "@/lib/api";
import { addDays, todayIso } from "@/lib/dates";

/** The student opened a problem's approved solution before clearing it: record that they asked for it. */
export async function markSolutionShown(lcNumber: number): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    await post(`/dsa/problems/${lcNumber}/solution/shown`);
    revalidatePath(`/dsa/${lcNumber}`);
    revalidatePath(`/dsa/${lcNumber}/code_editor`);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : "Something went wrong" };
  }
}

/**
 * The student marks a problem solved from its page: Cleared, solved today, first re-solve in 7 days
 * (CLAUDE.md). `cold` = solved without a hint, the solution, or a second trial.
 */
export async function markSolved(lcNumber: number, cold: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const today = todayIso();
    await patch(`/dsa/problems/${lcNumber}`, {
      status: "Cleared",
      dateSolved: today,
      resolveDue: addDays(today, 7),
      gotItCold: cold,
    });
    revalidatePath(`/dsa/${lcNumber}`);
    revalidatePath("/dsa");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : "Something went wrong" };
  }
}
