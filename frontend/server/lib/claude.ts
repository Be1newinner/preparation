import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import Anthropic from "@anthropic-ai/sdk";
import { betaJSONSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/beta/json-schema";
import { env } from "@server/config/env";
import { prisma } from "@server/lib/db";
import { AppError } from "@server/middlewares/errorHandler";

const run = promisify(execFile);

// ─── How the graders reach Claude: the local CLI or the Anthropic API ────────
// "cli": the Claude Code CLI on this machine, under the chosen login (subscription, no API bill).
// "api": the Anthropic API with ANTHROPIC_API_KEY (billed per token).
// Locally the header's Claude menu picks one (default CLI). On Vercel there is no CLI, so it is
// always "api". Ask Claude (the chat panel) always needs the CLI: it works in the repo.

export const CLAUDE_MODES = ["cli", "api"] as const;
export type ClaudeMode = (typeof CLAUDE_MODES)[number];
const MODE_KEY = "claude.mode";

/** The CLI can run here: not on Vercel, and the binary exists. */
export async function cliAvailable(): Promise<boolean> {
  if (env.HOSTED) return false;
  return fs.access(env.CLAUDE_BIN, fs.constants.X_OK).then(
    () => true,
    () => false
  );
}

export const apiAvailable = () => Boolean(env.ANTHROPIC_API_KEY);

export async function getClaudeMode(): Promise<ClaudeMode> {
  if (env.HOSTED) return "api";
  const row = await prisma.appState.findUnique({ where: { key: MODE_KEY } });
  return row?.value === "api" ? "api" : "cli";
}

export async function setClaudeMode(mode: ClaudeMode) {
  if (mode === "cli" && !(await cliAvailable()))
    throw new AppError(env.HOSTED ? "The hosted app has no Claude CLI: it always uses the API key" : `No Claude CLI at ${env.CLAUDE_BIN}`, 400);
  if (mode === "api" && !apiAvailable()) throw new AppError("Set ANTHROPIC_API_KEY in frontend/.env (or on Vercel) to use the API", 400);
  await prisma.appState.upsert({ where: { key: MODE_KEY }, create: { key: MODE_KEY, value: mode }, update: { value: mode } });
}

// ─── Which Claude login the dashboard uses (CLI mode) ────────────────────────
// Three CLI logins live on this machine: "main" (the CLI's default folder, ~/.claude), "gsb"
// (CLAUDE_CONFIG_DIR, ~/.gsb/config, what `claude-gsb` uses) and "tsd" (CLAUDE_TSD_CONFIG_DIR, ~/.tsd/config,
// what `claude-tsd` uses). The header's Claude menu picks one; every CLI call the
// dashboard makes (Ask Claude, the graders in CLI mode) then runs under it. The nightly scripts are not affected.

export const CLAUDE_ACCOUNTS = ["main", "gsb", "tsd"] as const;
export type ClaudeAccount = (typeof CLAUDE_ACCOUNTS)[number];
const ACCOUNT_KEY = "claude.account";
const DEFAULT_ACCOUNT: ClaudeAccount = "gsb";

/** The folder that holds the account's sessions and settings. */
const configDir = (account: ClaudeAccount) =>
  account === "main" ? path.join(os.homedir(), ".claude") : account === "tsd" ? env.CLAUDE_TSD_CONFIG_DIR : env.CLAUDE_CONFIG_DIR;
/** The file with the account's login details (the default login keeps it next to its folder). */
const profileFile = (account: ClaudeAccount) =>
  account === "main" ? path.join(os.homedir(), ".claude.json") : path.join(configDir(account), ".claude.json");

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
  else vars.CLAUDE_CONFIG_DIR = configDir(account);
  // A CLI run must use its own login, never the dashboard's API key
  delete vars.ANTHROPIC_API_KEY;
  return vars;
}

/**
 * The header's Claude menu: how the graders reach Claude (mode, and which modes can be picked
 * here), and the CLI logins with the email each is logged in as (null = not logged in).
 */
export async function claudeSettings() {
  const cli = await cliAvailable();
  const accounts = cli
    ? await Promise.all(
        CLAUDE_ACCOUNTS.map(async (id) => {
          let email: string | null = null;
          try {
            email = JSON.parse(await fs.readFile(profileFile(id), "utf8")).oauthAccount?.emailAddress ?? null;
          } catch {
            // no login file: shown as "not logged in"
          }
          return { id, email };
        })
      )
    : [];
  return {
    mode: await getClaudeMode(),
    hosted: env.HOSTED,
    available: { cli, api: apiAvailable() },
    model: env.ANTHROPIC_MODEL,
    current: await getClaudeAccount(),
    accounts,
  };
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

// ─── One structured call (the graders) ───────────────────────────────────────

/**
 * One structured call to Claude, used by the dashboard's graders (HLD check, recall practice,
 * own-HLD review). Returns the JSON that matches `schema`. Goes through the CLI or the API,
 * whichever the Claude menu has selected.
 */
export async function askClaude<T>(prompt: string, schema: object, system: string): Promise<T> {
  return (await getClaudeMode()) === "api" ? askClaudeApi<T>(prompt, schema, system) : askClaudeCli<T>(prompt, schema, system);
}

/** `claude -p` with no tools, no settings, no session: only the prompt decides. */
async function askClaudeCli<T>(prompt: string, schema: object, system: string): Promise<T> {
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

let client: Anthropic | undefined;

/**
 * The Anthropic Messages API with structured output (the SDK adds `additionalProperties: false`
 * and moves unsupported constraints into validation). Server-side fallbacks are on, so a
 * safety decline is retried on a fallback model instead of failing the grade.
 */
async function askClaudeApi<T>(prompt: string, schema: object, system: string): Promise<T> {
  if (!env.ANTHROPIC_API_KEY) throw new AppError("API mode needs ANTHROPIC_API_KEY (frontend/.env locally, or the Vercel project's env)", 503);
  // Stay inside a serverless function's time limit: one retry, two minutes per try
  client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 120_000, maxRetries: 1 });
  let message;
  try {
    message = await client.beta.messages.parse({
      model: env.ANTHROPIC_MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      messages: [{ role: "user", content: prompt }],
      output_config: { format: betaJSONSchemaOutputFormat(schema as { type: "object" }) },
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new AppError("The Anthropic API rejected ANTHROPIC_API_KEY", 502);
    if (e instanceof Anthropic.RateLimitError) throw new AppError("The Anthropic API is rate limiting: try again in a minute", 503);
    if (e instanceof Anthropic.APIError) throw new AppError(`Anthropic API error ${e.status ?? ""}: ${e.message}`, 502);
    throw new AppError(`Claude couldn't be reached (${(e as Error).message.split("\n")[0]})`, 502);
  }
  if (message.stop_reason === "refusal") throw new AppError("Claude declined to answer this one", 502);
  if (message.stop_reason === "max_tokens" || message.parsed_output == null) throw new AppError("Claude's answer was cut off or didn't match the format", 502);
  return message.parsed_output as T;
}
