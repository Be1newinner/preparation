"use server";

import { revalidatePath } from "next/cache";
import { ApiError, post, type GradedAnswer } from "@/lib/api";

/** Claude grades a typed recall answer (≈10–20 s); the API records it and moves the card. */
export type GradeResult = { ok: true; graded: GradedAnswer } | { ok: false; error: string };

export async function gradeCard(code: string, answer: string): Promise<GradeResult> {
  try {
    const graded = await post<GradedAnswer>(`/review/cards/${encodeURIComponent(code)}/grade`, { answer });
    revalidatePath("/");
    revalidatePath("/review");
    return { ok: true, graded };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : "Something went wrong" };
  }
}
