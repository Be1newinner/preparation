"use server";

import { revalidatePath } from "next/cache";
import { ApiError, post, type HldCheck, type OwnHldResult, type StoryTrack } from "@/lib/api";

/** Both rounds' check pages (HLD and frontend system design) and Today show these stories. */
function refresh() {
  revalidatePath("/hld/check");
  revalidatePath("/fsd/check");
  revalidatePath("/");
}

/**
 * The HLD check's writes. Each one waits for Claude (≈10–20 s) and returns the new state,
 * or the API's message so the page can show it instead of crashing.
 */
export type CheckResult = { ok: true; state: HldCheck } | { ok: false; error: string };

async function call(path: string, body?: unknown): Promise<CheckResult> {
  try {
    const state = await post<HldCheck>(path, body);
    refresh();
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

/** A design practised elsewhere (backend HLD or frontend SD): similar-title check, review, then the first question (≈30–60 s). */
export async function submitOwnHld(
  title: string,
  text: string,
  force: boolean,
  track: StoryTrack,
): Promise<{ ok: true; result: OwnHldResult } | { ok: false; error: string }> {
  try {
    const result = await post<OwnHldResult>("/stories/own", { title, text, force, track });
    refresh();
    return { ok: true, result };
  } catch (e) {
    return { ok: false, error: e instanceof ApiError ? e.message : "Something went wrong" };
  }
}
