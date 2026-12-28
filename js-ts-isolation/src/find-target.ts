import { existsSync, realpathSync, statSync } from "node:fs";
import path from "node:path";

/** Only code under these folders of the repo can be run. */
const CODE_ROOTS = ["lld", "llds_sol"];
const DEFAULT_ENTRIES = ["demo.ts", "index.ts", "main.ts", "demo.js", "index.js", "main.js"];
const RUNNABLE = /\.(ts|mts|cts|js|mjs|cjs)$/;

export interface Target {
  /** The folder the sandbox can see: all of lld/ or llds_sol/, because solutions import ../../shared. */
  codeRoot: string;
  /** The folder the code runs in. */
  projectDir: string;
  /** The file to run, relative to projectDir. Null when the folder has none (a probe can still run). */
  entry: string | null;
}

export class TargetError extends Error {}

/** Turns "lld/01_rate_limit" or "lld/01_rate_limit/index.ts" into a target inside an allowed folder. */
export function findTarget(repoRoot: string, requested: string): Target {
  const wanted = path.resolve(repoRoot, requested);
  if (!existsSync(wanted)) throw new TargetError(`No such file or folder: ${requested}`);
  // Compare real paths, so neither ".." nor a symlink leads out of the allowed folders
  const real = realpathSync(wanted);
  const codeRoot = CODE_ROOTS.map((name) => path.join(realpathSync(repoRoot), name)).find((root) => real.startsWith(root + path.sep));
  if (!codeRoot) throw new TargetError(`Only projects in ${CODE_ROOTS.map((r) => `${r}/`).join(" and ")} can be run, not ${requested}`);

  if (statSync(real).isDirectory()) {
    return { codeRoot, projectDir: real, entry: DEFAULT_ENTRIES.find((name) => existsSync(path.join(real, name))) ?? null };
  }
  if (!RUNNABLE.test(real)) throw new TargetError(`Not a JavaScript or TypeScript file: ${requested}`);
  return { codeRoot, projectDir: path.dirname(real), entry: path.basename(real) };
}
