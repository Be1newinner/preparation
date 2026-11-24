import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { env } from "@/config/env.js";
import { prisma } from "@/lib/db.js";
import { AppError } from "@/middlewares/errorHandler.js";

const run = promisify(execFile);

// ─── Which Claude login the dashboard uses ───────────────────────────────────
// Two CLI logins live on this machine: "main" (the CLI's default folder, ~/.claude) and "gsb"
// (CLAUDE_CONFIG_DIR, ~/.gsb/config, what `claude-gsb` uses). The header's account menu picks one; every call the dashboard
// makes (Ask Claude, the graders) then runs under it. The nightly scripts are not affected.

export const CLAUDE_ACCOUNTS = ["main", "gsb"] as const;
export type ClaudeAccount = (typeof CLAUDE_ACCOUNTS)[number];
const ACCOUNT_KEY = "claude.account";
const DEFAULT_ACCOUNT: ClaudeAccount = "gsb";

/** The folder that holds the account's sessions and settings. */
const configDir = (account: ClaudeAccount) => (account === "main" ? path.join(os.homedir(), ".claude") : env.CLAUDE_CONFIG_DIR);
/** The file with the account's login details (the default login keeps it next to its folder). */
const profileFile = (account: ClaudeAccount) => (account === "main" ? path.join(os.homedir(), ".claude.json") : path.join(env.CLAUDE_CONFIG_DIR, ".claude.json"));

export async function getClaudeAccount(): Promise<ClaudeAccount> {
  const row = await prisma.appState.findUnique({ where: { key: ACCOUNT_KEY } });
  return CLAUDE_ACCOUNTS.includes(row?.value as ClaudeAccount) ? (row!.value as ClaudeAccount) : DEFAULT_ACCOUNT;
}

export async function setClaudeAccount(account: ClaudeAccount) {
  await prisma.appState.upsert({ where: { key: ACCOUNT_KEY }, create: { key: ACCOUNT_KEY, value: account }, update: { value: account } });
}

/** The environment for a CLI run under that account. */
export function claudeEnv(account: ClaudeAccount): NodeJS.ProcessEnv {
  const vars = { ...process.env };
  // The default login must run with the variable unset: pointing it at ~/.claude is not the same
  if (account === "main") delete vars.CLAUDE_CONFIG_DIR;
  else vars.CLAUDE_CONFIG_DIR = env.CLAUDE_CONFIG_DIR;
  return vars;
}

/** Both accounts with the email each is logged in as (null = not logged in), and the one in use. */
export async function claudeAccounts() {
  const accounts = await Promise.all(
    CLAUDE_ACCOUNTS.map(async (id) => {
      let email: string | null = null;
      try {
        email = JSON.parse(await fs.readFile(profileFile(id), "utf8")).oauthAccount?.emailAddress ?? null;
      } catch {
        // no login file: shown as "not logged in"
      }
      return { id, email };
    })
  );
  return { current: await getClaudeAccount(), accounts };
}

/**
 * A chat is a CLI session, saved as a file inside the account's folder. Before resuming under
 * `account`, bring over the newest copy of that file if another account has it, so a chat goes
 * on after the account is switched.
 */
export async function bringSession(sessionId: string, cwd: string, account: ClaudeAccount) {
  const file = (a: ClaudeAccount) => path.join(configDir(a), "projects", cwd.replace(/[^a-zA-Z0-9]/g, "-"), `${sessionId}.jsonl`);
  const mtime = (a: ClaudeAccount) => fs.stat(file(a)).then((s) => s.mtimeMs, () => 0);
  const mine = await mtime(account);
  for (const other of CLAUDE_ACCOUNTS) {
    if (other === account || (await mtime(other)) <= mine) continue;
    await fs.mkdir(path.dirname(file(account)), { recursive: true });
    await fs.copyFile(file(other), file(account));
  }
}

/**
 * One structured call to the local Claude Code CLI (`claude -p`), used by the dashboard's graders
 * (HLD check, recall practice). No tools, no settings, no session: only the prompt decides.
 */
export async function askClaude<T>(prompt: string, schema: object, system: string): Promise<T> {
  let stdout: string;
  const account = await getClaudeAccount();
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
      { cwd: os.tmpdir(), timeout: 180_000, maxBuffer: 10 * 1024 * 1024, env: claudeEnv(account) }
    ));
  } catch (e) {
    throw new AppError(`Claude couldn't be reached (${(e as Error).message.split("\n")[0]}). Is the "${account}" Claude account logged in?`, 502);
  }
  const out = JSON.parse(stdout) as { is_error?: boolean; result?: string; structured_output?: T };
  if (out.is_error || !out.structured_output) throw new AppError(`Claude returned an error: ${out.result ?? "no output"}`, 502);
  return out.structured_output;
}
