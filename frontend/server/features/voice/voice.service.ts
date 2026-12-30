import { fork, type ChildProcess } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { env } from "@server/config/env";
import { logger } from "@server/lib/logger";
import { AppError } from "@server/middlewares/errorHandler";

/**
 * Speech for the voice chat. The models run in a helper process (voice-worker/worker.mjs), started
 * on first use and stopped after 10 idle minutes, so it costs no memory when voice isn't used.
 */

const IDLE_MS = 10 * 60_000;

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void };
type Job = { type: "transcribe"; pcm: Buffer } | { type: "speak"; text: string };
type WorkerMessage =
  | { type: "progress"; loaded: number; total: number }
  | { type: "ready" }
  | { type: "failed"; message: string }
  | { type: "result"; id: number; value?: unknown; error?: string };

interface Engine {
  child: ChildProcess;
  ready: Promise<void>;
  isReady: boolean;
  progress: { loaded: number; total: number } | null;
  pending: Map<number, Pending>;
  nextId: number;
  idle?: NodeJS.Timeout;
}

// On globalThis: a dev-server reload of this module must not leave a second helper running
const store = globalThis as typeof globalThis & { __prepVoice?: Engine };

function start(): Engine {
  // Run as a file by plain Node, not part of the bundle: `next build` must not try to resolve it
  const worker = path.join(/* turbopackIgnore: true */ process.cwd(), "voice-worker", "worker.mjs");
  const child = fork(/* turbopackIgnore: true */ worker, [], {
    serialization: "advanced", // sends audio as binary
    execArgv: [],
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      NODE_ENV: "production",
      PREP_VOICE_CACHE: path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), ".cache"), "preparation-voice"),
    },
  });
  let onReady!: () => void;
  let onFail!: (e: Error) => void;
  const ready = new Promise<void>((resolve, reject) => {
    onReady = resolve;
    onFail = reject;
  });
  ready.catch(() => {}); // callers that wait for it get the error; nobody waiting is fine too
  const engine: Engine = { child, ready, isReady: false, progress: null, pending: new Map(), nextId: 1 };

  const close = (e: Error) => {
    if (store.__prepVoice === engine) store.__prepVoice = undefined;
    clearTimeout(engine.idle);
    onFail(e);
    for (const p of engine.pending.values()) p.reject(e);
    engine.pending.clear();
  };
  child.on("message", (raw) => {
    const m = raw as WorkerMessage;
    if (m.type === "progress") engine.progress = { loaded: m.loaded, total: m.total };
    else if (m.type === "ready") {
      engine.isReady = true;
      onReady();
    } else if (m.type === "failed") close(new AppError(`Voice couldn't start: ${m.message}`, 503));
    else {
      const p = engine.pending.get(m.id);
      engine.pending.delete(m.id);
      if (m.error) p?.reject(new Error(m.error));
      else p?.resolve(m.value);
    }
  });
  child.on("error", (e) => close(e));
  child.on("exit", (code) => {
    if (code) logger.warn({ code }, "Voice helper stopped");
    close(new AppError("The voice helper stopped. Try again.", 503));
  });
  return engine;
}

function engine(): Engine {
  if (env.HOSTED) throw new AppError("Voice chat runs on your own machine only", 503);
  const e = (store.__prepVoice ??= start());
  clearTimeout(e.idle);
  e.idle = setTimeout(() => e.child.kill(), IDLE_MS);
  e.idle.unref();
  return e;
}

/** `signal`: nobody waits for this any more; it is dropped if it hasn't started. */
async function run(job: Job, signal?: AbortSignal): Promise<unknown> {
  const e = engine();
  await e.ready;
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const id = e.nextId++;
    signal?.addEventListener("abort", () => {
      if (!e.pending.delete(id)) return; // already answered
      if (e.child.connected) e.child.send({ type: "cancel", id });
      reject(signal.reason as Error);
    }, { once: true });
    e.pending.set(id, { resolve, reject });
    e.child.send({ id, ...job }, (err) => {
      if (!err) return;
      e.pending.delete(id);
      reject(err);
    });
  });
}

/** Starts the helper and waits until both models are loaded (the first time ever: downloaded). */
export async function warm() {
  await engine().ready;
}

export function status() {
  const e = store.__prepVoice;
  return { ready: Boolean(e?.isReady), progress: e && !e.isReady ? e.progress : null };
}

/** What Whisper writes for silence and noise: "[BLANK_AUDIO]", "(wind blowing)", "*music*", "." */
export function cleanTranscript(text: string): string {
  const t = text.replace(/\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g, " ").replace(/\s+/g, " ").trim();
  return /[\p{L}\p{N}]/u.test(t) ? t : "";
}

/** 16 kHz mono 16-bit PCM → text ("" = nothing was said). */
export async function transcribe(pcm: Buffer): Promise<string> {
  return cleanTranscript(String(await run({ type: "transcribe", pcm })));
}

/** One sentence → WAV. */
export async function speak(text: string, signal?: AbortSignal): Promise<Buffer> {
  return Buffer.from((await run({ type: "speak", text }, signal)) as Uint8Array);
}
