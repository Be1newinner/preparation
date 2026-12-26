"use server";

import { ApiError, post, type SolutionLanguage, type SolutionRun } from "@/lib/api";

/** Runs a solution's demo on the machine the app runs on. */
export async function runLldSolution(
  number: number,
  language: SolutionLanguage,
): Promise<{ ok: true; run: SolutionRun } | { ok: false; error: string }> {
  try {
    return { ok: true, run: await post<SolutionRun>(`/design/lld/problems/${Number(number)}/solution/run?language=${encodeURIComponent(language)}`) };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : "Something went wrong" };
  }
}
