import { spawnSync } from "node:child_process";
import { globSync } from "node:fs";

/** Runs every demo; exits with 1 if any of them fails. */
const demos = globSync(["*/*/demo.ts", "*/*/python/demo.py"], { cwd: import.meta.dirname }).sort();
let failed = 0;

for (const demo of demos) {
  // -B: no __pycache__ folders next to the code
  const [command, args] = demo.endsWith(".py") ? ["python3", ["-B", demo]] : [process.execPath, [demo]];
  const run = spawnSync(command, args, { cwd: import.meta.dirname, encoding: "utf8" });
  const passed = run.stdout.split("\n").filter((line) => line.startsWith("✓")).length;
  console.log(`${run.status === 0 ? "✓" : "✗"} ${demo} (${passed} checks)`);
  if (run.status !== 0) {
    failed++;
    console.log(run.stdout + run.stderr);
  }
}
console.log(`\n${demos.length - failed} / ${demos.length} demos passed`);
process.exitCode = failed > 0 ? 1 : 0;
