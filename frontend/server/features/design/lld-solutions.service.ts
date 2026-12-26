import { execFile, type ExecFileException } from "node:child_process";
import { access, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { env } from "@server/config/env";
import { AppError } from "@server/middlewares/errorHandler";

/**
 * Reference solutions are code, so they live in the repo: llds_sol/<group>/<NN>-<name>/, where NN is
 * the LLD problem's number. Where the repo isn't there (a hosted deploy), there are no solutions.
 */
export interface SolutionFile {
  path: string;
  content: string;
}

const solutionsRoot = () => path.resolve(env.CONTENT_ROOT, "llds_sol");
const SHARED_FOLDER = "shared";
const SHOWN_EXTENSIONS = new Set([".ts", ".tsx", ".py", ".css", ".json", ".md"]);

async function subfolders(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
  return entries.filter((e) => e.isDirectory() && e.name !== "node_modules").map((e) => e.name);
}

async function findFolder(number: number): Promise<string | null> {
  for (const group of await subfolders(solutionsRoot())) {
    const names = await subfolders(path.join(solutionsRoot(), group));
    const name = names.find((n) => Number(n.match(/^(\d+)-/)?.[1]) === number);
    if (name) return path.join(group, name);
  }
  return null;
}

async function readFolder(folder: string): Promise<SolutionFile[]> {
  const absolute = path.join(solutionsRoot(), folder);
  const entries = await readdir(absolute, { withFileTypes: true }).catch(() => []);
  const files = await Promise.all(
    entries
      .filter((e) => e.isFile() && SHOWN_EXTENSIONS.has(path.extname(e.name)))
      .map(async (e) => ({
        path: path.posix.join(folder.split(path.sep).join("/"), e.name),
        content: await readFile(path.join(absolute, e.name), "utf8"),
      }))
  );
  const nested = await Promise.all(
    (await subfolders(absolute)).map((name) => readFolder(path.join(folder, name)))
  );
  return [...files, ...nested.flat()];
}

/** The solution's files plus the shared ones they import. Empty when there is no solution yet. */
export async function readSolution(number: number): Promise<SolutionFile[]> {
  const folder = await findFolder(number);
  if (!folder) return [];
  const [own, shared] = await Promise.all([readFolder(folder), readFolder(SHARED_FOLDER)]);
  const isPython = (file: SolutionFile) => file.path.endsWith(".py");
  return [...own, ...(own.some(isPython) ? shared : shared.filter((file) => !isPython(file)))];
}

export interface SolutionRun {
  command: string;
  output: string;
  /** Null when it was stopped (too slow, or too much output). */
  exitCode: number | null;
  durationMs: number;
}

export type SolutionLanguage = "typescript" | "python";

const RUN_TIMEOUT_MS = 10_000;
const MAX_OUTPUT_BYTES = 200_000;

const RUNNERS: Record<SolutionLanguage, { mainFile: string; name: string; executable: string; options: string[] }> = {
  typescript: { mainFile: "demo.ts", name: "node", executable: process.execPath, options: [] },
  // -B: no __pycache__ folders next to the code
  python: { mainFile: "python/demo.py", name: "python3", executable: "python3", options: ["-B"] },
};

/**
 * Runs a solution's demo. Only a file that is already in llds_sol/ can run: the caller picks a
 * problem number and a language, never code, a path or arguments. The child gets none of the app's
 * environment (it holds the database URL and tokens).
 */
export async function runSolution(number: number, language: SolutionLanguage = "typescript"): Promise<SolutionRun> {
  const folder = await findFolder(number);
  if (!folder) throw new AppError(`LLD #${number} has no solution to run`, 404);
  const runner = RUNNERS[language];
  const file = path.posix.join(folder.split(path.sep).join("/"), runner.mainFile);
  const exists = await access(path.join(solutionsRoot(), file)).then(() => true, () => false);
  if (!exists) throw new AppError(`LLD #${number} has no ${language} solution to run`, 404);
  const startedAtMs = Date.now();

  return new Promise((resolve) => {
    execFile(
      runner.executable,
      [...runner.options, file],
      {
        cwd: solutionsRoot(),
        // ELECTRON_RUN_AS_NODE: inside the packaged desktop app, execPath is Electron; this makes it act as plain Node
        env: { PATH: process.env.PATH, ELECTRON_RUN_AS_NODE: "1", PYTHONUTF8: "1" } as unknown as NodeJS.ProcessEnv,
        timeout: RUN_TIMEOUT_MS,
        killSignal: "SIGKILL",
        maxBuffer: MAX_OUTPUT_BYTES,
      },
      (error, stdout, stderr) => {
        const exitCode = error ? (typeof error.code === "number" ? error.code : null) : 0;
        resolve({
          command: `${runner.name} ${file}`,
          output: `${stdout}${stderr}${exitCode === null ? `\nStopped: ${stopReason(error!, runner.name)}` : ""}`.trim(),
          exitCode,
          durationMs: Date.now() - startedAtMs,
        });
      }
    );
  });
}

function stopReason(error: ExecFileException, program: string): string {
  if (String(error.code) === "ENOENT") return `${program} isn't installed, or isn't on the app's PATH`;
  return error.killed ? "it ran too long or printed too much" : error.message;
}
