import path from "node:path";
import { parseArgs } from "node:util";
import { findTarget, TargetError } from "./src/find-target.ts";
import { IsolationUnavailableError, MEMORY_LIMIT_MB, runIsolated, type StopReason } from "./src/run-isolated.ts";

const USAGE = `Usage: node js-ts-isolation/cli.ts <project folder or file> [--probe '<TypeScript>'] [--timeout <seconds>]
  node js-ts-isolation/cli.ts lld/01_rate_limit
  node js-ts-isolation/cli.ts lld/01_rate_limit/index.ts --timeout 30
  node js-ts-isolation/cli.ts lld/01_rate_limit --probe 'import { X } from "./src/x.ts"; console.log(new X())'`;

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const DEFAULT_TIMEOUT_S = 10;
const MAX_TIMEOUT_S = 60;
/** The runner's own exit codes; anything else is the code's. */
const EXIT = { stopped: 124, notRun: 125 };

const STOPPED: Record<StopReason, (timeoutS: number) => string> = {
  timeout: (s) => `it was still running after ${s} s (endless loop, or an open timer)`,
  "too-much-output": () => "it printed too much",
  killed: () => `it crashed or went over the ${MEMORY_LIMIT_MB} MB memory limit`,
};

function readArguments() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { probe: { type: "string" }, timeout: { type: "string", default: String(DEFAULT_TIMEOUT_S) } },
  });
  const timeoutS = Number(values.timeout);
  if (positionals.length !== 1) throw new TargetError(USAGE);
  if (!(timeoutS > 0 && timeoutS <= MAX_TIMEOUT_S)) throw new TargetError(`--timeout must be between 0 and ${MAX_TIMEOUT_S} seconds`);
  const target = findTarget(REPO_ROOT, positionals[0]!);
  if (values.probe === undefined && !target.entry) throw new TargetError(`No demo.ts or index.ts in ${positionals[0]}: name a file, or pass --probe`);
  return { target, probe: values.probe, timeoutS };
}

try {
  const { target, probe, timeoutS } = readArguments();
  const { exitCode, stopped, durationMs } = await runIsolated({
    target,
    probe,
    timeoutMs: timeoutS * 1000,
    onOutput: (stream, text) => process[stream].write(text),
  });
  console.log(`\n── ${stopped ? `stopped: ${STOPPED[stopped](timeoutS)}` : `exit code ${exitCode}`} · ${durationMs} ms`);
  process.exitCode = exitCode ?? EXIT.stopped;
} catch (error) {
  if (error instanceof IsolationUnavailableError) console.error(`Not run, no isolation: ${error.message}`);
  else console.error((error as Error).message);
  process.exitCode = EXIT.notRun;
}
