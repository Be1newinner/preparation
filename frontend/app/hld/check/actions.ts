"use server";

import { revalidatePath } from "next/cache";
import { ApiError, post, type HldCheck, type OwnHldResult } from "@/lib/api";

/**
 * The HLD check's writes. Each one waits for Claude (≈10–20 s) and returns the new state,
 * or the API's message so the page can show it instead of crashing.
 */
export type CheckResult = { ok: true; state: HldCheck } | { ok: false; error: string };

async function call(path: string, body?: unknown): Promise<CheckResult> {
  try {
    const state = await post<HldCheck>(path, body);
    revalidatePath("/hld/check");
    return { ok: true, state };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : "Something went wrong" };
  }
}

export async function startCheck(n: number) {
  return call(`/stories/${n}/check/start`);
}

export async function submitWriteUp(n: number, text: string) {
  return call(`/stories/${n}/check/write-up`, { text });
}

export async function submitAnswer(n: number, text: string) {
  return call(`/stories/${n}/check/answer`, { text });
}

/** An HLD practised elsewhere: similar-title check, review, then the first question (≈30–60 s). */
export async function submitOwnHld(title: string, text: string, force: boolean): Promise<{ ok: true; result: OwnHldResult } | { ok: false; error: string }> {
  try {
    const result = await post<OwnHldResult>("/stories/own", { title, text, force });
    revalidatePath("/hld/check");
    return { ok: true, result };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : "Something went wrong" };
  }
}
