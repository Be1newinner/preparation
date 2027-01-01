import { spawn } from "node:child_process";
import { realpathSync } from "node:fs";
import type { Target } from "./find-target.ts";

export const MEMORY_LIMIT_MB = 384;
const HEAP_LIMIT_MB = 256;
const MAX_THREADS = 64;
const MAX_OUTPUT_BYTES = 200_000;
const SETUP_CHECK_TIMEOUT_MS = 5_000;

export type OutputStream = "stdout" | "stderr";
export type StopReason = "timeout" | "too-much-output" | "killed";

export interface RunOptions {
  target: Target;
  /** Code to run instead of the entry file. Its relative imports start at the project folder. */
  probe?: string;
  timeoutMs: number;
  /** Called with each piece of output as soon as the code prints it. */
  onOutput: (stream: OutputStream, text: string) => void;
}

export interface RunResult {
  /** Null when the code was stopped. */
  exitCode: number | null;
  stopped: StopReason | null;
  durationMs: number;
}

/**
 * Loaded before the code: makes its prints wait while the output pipe is full. Otherwise Node queues them in
 * memory, and a loop that never pauses dies of a full heap before its output gets here.
 */
const BLOCKING_OUTPUT =
  "data:text/javascript,for (const s of [process.stdout, process.stderr]) s._handle?.setBlocking?.(true)";

/** The sandbox couldn't be set up. The code was not run: it never runs without isolation. */
export class IsolationUnavailableError extends Error {}

/** Host variables systemd-run needs to reach the user's systemd. The code itself gets none of them. */
function launcherEnv(): NodeJS.ProcessEnv {
  const { PATH, XDG_RUNTIME_DIR, DBUS_SESSION_BUS_ADDRESS } = process.env;
  return { PATH, XDG_RUNTIME_DIR, DBUS_SESSION_BUS_ADDRESS } as unknown as NodeJS.ProcessEnv;
}

/**
 * systemd-run caps memory, CPU and threads for everything inside; bwrap gives it its own file system,
 * network and processes. Only system libraries, Node and the code folder are visible, all read-only.
 */
function sandboxCommand(target: Target, command: string[]): string[] {
  return [
    "systemd-run", "--user", "--scope", "--quiet", "--collect",
    "-p", `MemoryMax=${MEMORY_LIMIT_MB}M`, "-p", "MemorySwapMax=0", "-p", `TasksMax=${MAX_THREADS}`, "-p", "CPUQuota=200%",
    // Without this, GNOME shows "Device memory is nearly full" whenever code hits the sandbox's own memory cap
    "-p", "OOMPolicy=continue",
    // Not --clearenv alone: the code could still read bwrap's own environment in /proc/1/environ
    "env", "-i", "/usr/bin/bwrap",
    "--unshare-all", "--die-with-parent", "--new-session", "--cap-drop", "ALL",
    "--ro-bind", "/usr", "/usr",
    "--symlink", "usr/bin", "/bin", "--symlink", "usr/lib", "/lib", "--symlink", "usr/lib64", "/lib64",
    "--ro-bind-try", "/etc/ld.so.cache", "/etc/ld.so.cache",
    "--ro-bind-try", "/etc/localtime", "/etc/localtime",
    "--proc", "/proc", "--dev", "/dev",
    "--size", String(64 * 1024 * 1024), "--tmpfs", "/tmp",
    "--ro-bind", realpathSync(process.execPath), "/runtime/node",
    "--ro-bind", target.codeRoot, target.codeRoot,
    "--chdir", target.projectDir,
    "--clearenv", "--setenv", "PATH", "/usr/bin", "--setenv", "HOME", "/tmp", "--setenv", "NODE_NO_WARNINGS", "1",
    "--", ...command,
  ];
}

function launch(target: Target, command: string[]) {
  const [program, ...args] = sandboxCommand(target, command);
  return spawn(program!, args, { env: launcherEnv(), stdio: ["ignore", "pipe", "pipe"] });
}

/** Starts Node in the sandbox without any user code, so a setup failure can't look like a bug in the code. */
async function assertSandboxWorks(target: Target): Promise<void> {
  const child = launch(target, ["/runtime/node", "--version"]);
  const timer = setTimeout(() => child.kill("SIGKILL"), SETUP_CHECK_TIMEOUT_MS);
  let errors = "";
  child.stdout.resume();
  child.stderr.on("data", (chunk: Buffer) => (errors += chunk.toString()));
  const code = await new Promise<number | null>((resolve) => {
    child.on("error", (error) => {
      errors += error.message;
      resolve(null);
    });
    child.on("close", resolve);
  });
  clearTimeout(timer);
  if (code !== 0) throw new IsolationUnavailableError(errors.trim() || "the sandbox didn't start (needs Linux with bubblewrap and systemd)");
}

export async function runIsolated({ target, probe, timeoutMs, onOutput }: RunOptions): Promise<RunResult> {
  await assertSandboxWorks(target);
  const code = probe === undefined ? [`./${target.entry}`] : ["--input-type=module-typescript", "--eval", probe];
  const startedAtMs = performance.now();
  const child = launch(target, ["/runtime/node", `--max-old-space-size=${HEAP_LIMIT_MB}`, "--import", BLOCKING_OUTPUT, ...code]);

  let stopped: StopReason | null = null;
  const stop = (reason: StopReason) => {
    stopped ??= reason;
    child.kill("SIGKILL"); // bwrap dies, and its process namespace takes everything inside with it
  };
  const timer = setTimeout(() => stop("timeout"), timeoutMs);

  let bytesLeft = MAX_OUTPUT_BYTES;
  for (const stream of ["stdout", "stderr"] as const) {
    const decoder = new TextDecoder(); // a character can be split over two chunks
    child[stream].on("data", (chunk: Buffer) => {
      if (bytesLeft <= 0) return;
      const shown = chunk.subarray(0, bytesLeft);
      bytesLeft -= shown.length;
      onOutput(stream, decoder.decode(shown, { stream: true }));
      if (bytesLeft <= 0) stop("too-much-output");
    });
  }

  const [exitCode, signal] = await new Promise<[number | null, NodeJS.Signals | null]>((resolve, reject) => {
    child.on("error", reject);
    child.on("close", (exit, sig) => resolve([exit, sig]));
  });
  clearTimeout(timer);
  // 128 + n: killed by signal n inside the sandbox. 134 is V8 giving up on memory, 137 the kernel doing it.
  if (!stopped && (signal || (exitCode ?? 0) > 128)) stopped = "killed";
  return { exitCode: stopped ? null : exitCode, stopped, durationMs: Math.round(performance.now() - startedAtMs) };
}
