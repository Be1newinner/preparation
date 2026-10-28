import { execFile } from "node:child_process";
import os from "node:os";
import { promisify } from "node:util";
import { env } from "@/config/env.js";
import { AppError } from "@/middlewares/errorHandler.js";

const run = promisify(execFile);

/**
 * One structured call to the local Claude Code CLI (`claude -p`), used by the dashboard's graders
 * (HLD check, recall practice). No tools, no settings, no session: only the prompt decides.
 */
export async function askClaude<T>(prompt: string, schema: object, system: string): Promise<T> {
  let stdout: string;
  try {
    ({ stdout } = await run(
      env.CLAUDE_BIN,
      [
        "-p",
        prompt,
        "--output-format",
        "json",
        "--json-schema",
        JSON.stringify(schema),
        "--system-prompt",
        system,
        "--tools",
        "",
        "--setting-sources",
        "",
        "--strict-mcp-config",
        "--no-session-persistence",
      ],
      // A neutral folder: the repo's CLAUDE.md must not steer the grader
      { cwd: os.tmpdir(), timeout: 180_000, maxBuffer: 10 * 1024 * 1024, env: { ...process.env, CLAUDE_CONFIG_DIR: env.CLAUDE_CONFIG_DIR } }
    ));
  } catch (e) {
    throw new AppError(`Claude couldn't be reached (${(e as Error).message.split("\n")[0]}). Is the claude CLI logged in?`, 502);
  }
  const out = JSON.parse(stdout) as { is_error?: boolean; result?: string; structured_output?: T };
  if (out.is_error || !out.structured_output) throw new AppError(`Claude returned an error: ${out.result ?? "no output"}`, 502);
  return out.structured_output;
}
