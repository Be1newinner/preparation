import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { env } from "@server/config/env";
import { bringSession, claudeEnv, cliAvailable, getClaudeAccount } from "@server/lib/claude";
import { prisma } from "@server/lib/db";
import { AppError } from "@server/middlewares/errorHandler";
import { recordAnnotationTurn, type AnchorInput } from "@server/features/annotations/annotations.service";

/**
 * The dashboard's "Ask Claude" panel: one message runs the local Claude Code CLI in the project
 * (so it follows CLAUDE.md, the skills and .claude/prep-api.md) and streams its reply back.
 * A conversation is a CLI session: the first message starts it, the next ones resume it.
 *
 * What the chat may do: read any file and the prep data (get.sh), and write prep data only
 * through scripts/prep-api/chat-write.sh (POST/PATCH/PUT to the local API). No file edits,
 * no other shell commands, no MCP servers.
 */

const ALLOWED = ["Read", "Glob", "Grep", "Skill", "Bash(scripts/prep-api/get.sh:*)", "Bash(scripts/prep-api/chat-write.sh:*)"];
const DENIED = ["Write", "Edit", "NotebookEdit"];

const SYSTEM = (page: string | undefined) => `You are the student's study assistant in the "Ask Claude" side panel of their prep dashboard (http://localhost:9121${page ? `; they are on the page ${page}` : ""}).
Follow the project's CLAUDE.md and skills: the SDE-2 bar, review → log → learn for DSA, the HLD check rules, honesty about inferences.
- Read prep data with scripts/prep-api/get.sh <path>. Write it only with scripts/prep-api/chat-write.sh METHOD PATH 'JSON' (calls are in .claude/prep-api.md). You can't edit files or run other commands.
- When the student gives you an answer (a DSA solution, a system design answer, a recall answer), grade it at the SDE-2 bar first. Then, when the rules say so, record it (mark Cleared, log the trial, save the write-up, …) and say in one line exactly what you recorded. If it isn't good enough yet, say what's missing and record nothing as complete.
- Keep replies short and in markdown. The student works in the dashboard, not a terminal: never tell them to run commands; link pages as http://localhost:9121/….
- The daily system design story rule doesn't apply inside this panel unless the student asks for it.`;

export type AnnotationPayload = NonNullable<Awaited<ReturnType<typeof recordAnnotationTurn>>>;

export type ChatEvent =
  | { type: "session"; id: string }
  | { type: "text"; delta: string }
  | { type: "tool"; summary: string }
  | { type: "annotation"; annotation: AnnotationPayload }
  | { type: "done"; text: string; costUsd: number | null }
  | { type: "error"; message: string };

const running = new Map<string, ChildProcess>(); // one reply at a time per conversation

/** A short line for the panel: what Claude is doing right now. */
function toolSummary(name: string, input: Record<string, unknown>): string {
  const s = (v: unknown, n = 90) => String(v ?? "").replace(/\s+/g, " ").slice(0, n);
  if (name === "Bash") return s(input.command).replace(/^scripts\/prep-api\//, "");
  if (name === "Read") return `Read ${path.relative(path.resolve(env.CONTENT_ROOT), s(input.file_path, 200))}`;
  if (name === "Grep") return `Search “${s(input.pattern, 50)}”`;
  if (name === "Glob") return `Find ${s(input.pattern, 60)}`;
  if (name === "Skill") return `Use the ${s(input.skill ?? input.name, 40)} skill`;
  return name;
}

/**
 * Runs one message and calls `emit` for every event; resolves when the reply is complete.
 * `signal` aborts (the panel closed or the student pressed Stop).
 */
export async function runChat(
  opts: { message: string; sessionId?: string; page?: string; anchor?: AnchorInput; annotationId?: string },
  emit: (e: ChatEvent) => void,
  signal: AbortSignal
) {
  // The chat is an agent working in the repo: it needs the local CLI, whatever the graders' mode
  if (!(await cliAvailable()))
    throw new AppError(env.HOSTED ? "Ask Claude needs the local Claude CLI: open the dashboard on your machine (pnpm dev)" : `No Claude CLI at ${env.CLAUDE_BIN}`, 503);

  const targetAnnotation = opts.annotationId
    ? await prisma.pageAnnotation.findUnique({ where: { id: opts.annotationId }, select: { id: true, sessionId: true } })
    : null;
  if (opts.annotationId && !targetAnnotation) throw new AppError("This highlight no longer exists", 404);

  const resolvedSessionId = targetAnnotation?.sessionId ?? opts.sessionId;
  const isNew = !resolvedSessionId;
  const sessionId = resolvedSessionId ?? randomUUID();
  if (!isNew && !(await prisma.chatSession.findUnique({ where: { id: sessionId } }))) throw new AppError("This chat no longer exists: start a new one", 404);
  if (running.has(sessionId)) throw new AppError("Claude is still answering your last message", 409);

  const snippet = opts.anchor ? `${opts.anchor.prefix}${opts.anchor.quote}${opts.anchor.suffix}`.replace(/\s+/g, " ").trim() : "";
  const cliPrompt = opts.anchor
    ? `Highlighted text on ${opts.anchor.scopeKey}: "${opts.anchor.quote}"\nSurrounding context: "${snippet}"\n\nQuestion: ${opts.message}`
    : opts.message;
  const storedUserContent = opts.anchor ? `> "${opts.anchor.quote}"\n\n${opts.message}` : opts.message;
  const sessionTitle = (opts.anchor ? `"${opts.anchor.quote.slice(0, 35)}" — ${opts.message}` : opts.message)
    .replace(/\s+/g, " ")
    .slice(0, 80);

  const args = [
    "-p",
    cliPrompt,
    "--output-format",
    "stream-json",
    "--verbose",
    "--include-partial-messages",
    "--strict-mcp-config",
    "--append-system-prompt",
    SYSTEM(opts.page),
    "--allowedTools",
    ...ALLOWED,
    "--disallowedTools",
    ...DENIED,
    ...(isNew ? ["--session-id", sessionId] : ["--resume", sessionId]),
  ];
  const cwd = path.resolve(env.CONTENT_ROOT); // the project: CLAUDE.md, skills, scripts
  const account = await getClaudeAccount();
  // The chat may have been started under the other account
  if (!isNew) await bringSession(sessionId, cwd, account).catch(() => {});
  if (running.has(sessionId)) throw new AppError("Claude is still answering your last message", 409);
  const child = spawn(env.CLAUDE_BIN, args, {
    cwd,
    env: claudeEnv(account),
    stdio: ["ignore", "pipe", "pipe"],
  });
  running.set(sessionId, child);
  const stop = () => child.kill("SIGTERM");
  signal.addEventListener("abort", stop);

  if (isNew) {
    await prisma.chatSession.create({ data: { id: sessionId, title: sessionTitle } });
  }
  await prisma.chatMessage.create({ data: { sessionId, role: "user", content: storedUserContent, page: opts.page } });
  emit({ type: "session", id: sessionId });

  const tools: string[] = [];
  let text = "";
  let final: { text: string; costUsd: number | null; error?: string } | null = null;
  let stderr = "";
  let buffer = "";

  const handle = (line: string) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the CLI's stream-json events are untyped
    let ev: Record<string, any>;
    try {
      ev = JSON.parse(line);
    } catch {
      return;
    }
    if (ev.type === "stream_event" && ev.event?.type === "content_block_delta" && ev.event.delta?.type === "text_delta") {
      if (ev.parent_tool_use_id) return; // a subagent's text, not the reply
      text += ev.event.delta.text;
      emit({ type: "text", delta: ev.event.delta.text });
    } else if (ev.type === "stream_event" && ev.event?.type === "message_start" && text && !text.endsWith("\n\n")) {
      // a new assistant message after tool calls: keep the parts apart
      text += "\n\n";
      emit({ type: "text", delta: "\n\n" });
    } else if (ev.type === "assistant" && !ev.parent_tool_use_id) {
      for (const block of ev.message?.content ?? []) {
        if (block.type === "tool_use") {
          const summary = toolSummary(block.name, block.input ?? {});
          tools.push(summary);
          emit({ type: "tool", summary });
        }
      }
    } else if (ev.type === "result") {
      final = { text: typeof ev.result === "string" ? ev.result : text, costUsd: ev.total_cost_usd ?? null, error: ev.is_error ? String(ev.result ?? "error") : undefined };
    }
  };

  child.stdout!.on("data", (chunk: Buffer) => {
    buffer += chunk.toString();
    let i;
    while ((i = buffer.indexOf("\n")) >= 0) {
      handle(buffer.slice(0, i));
      buffer = buffer.slice(i + 1);
    }
  });
  child.stderr!.on("data", (chunk: Buffer) => (stderr += chunk.toString()));

  const code: number | null = await new Promise((resolve) => {
    child.on("close", resolve);
    child.on("error", (e) => {
      stderr += e.message;
      resolve(-1);
    });
  });
  running.delete(sessionId);
  signal.removeEventListener("abort", stop);
  if (buffer.trim()) handle(buffer);

  const f = final as { text: string; costUsd: number | null; error?: string } | null;
  if (signal.aborted) {
    const partial = text.trim() ? `${text.trim()}\n\n_(stopped)_` : "_(stopped)_";
    await prisma.chatMessage.create({ data: { sessionId, role: "assistant", content: partial, tools: tools.join("\n") || null } });
    return;
  }
  if (!f || f.error || code !== 0) {
    const message = f?.error ?? (stderr.trim().split("\n").pop() || `Claude exited with code ${code}`);
    await prisma.chatMessage.create({ data: { sessionId, role: "assistant", content: `⚠️ ${message}`, tools: tools.join("\n") || null } });
    emit({ type: "error", message: `Claude couldn't answer: ${message}` });
    return;
  }
  // The streamed text has every part of the reply; the result holds only the last part
  const reply = text.trim() || f.text;
  await prisma.chatMessage.create({ data: { sessionId, role: "assistant", content: reply, tools: tools.join("\n") || null } });
  await prisma.chatSession.update({ where: { id: sessionId }, data: { updatedAt: new Date() } });
  const annotation = await recordAnnotationTurn({
    sessionId,
    question: opts.message,
    answer: reply,
    anchor: opts.anchor,
    annotationId: opts.annotationId,
  });
  if (annotation) emit({ type: "annotation", annotation });
  emit({ type: "done", text: reply, costUsd: f.costUsd });
}

const KEEP_PER_PAGE = 10;
const KEEP_MONTHS = 3;

/**
 * Deletes old chats and returns the ones kept, newest first. A chat belongs to the page its
 * first message was sent from. Kept: each page's 10 newest chats, if used in the last 3 months.
 * Sessions attached to saved page highlights are never pruned.
 */
async function pruneSessions() {
  const all = await prisma.chatSession.findMany({
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      updatedAt: true,
      annotation: { select: { id: true } },
      messages: { orderBy: { id: "asc" }, take: 1, select: { page: true } },
    },
  });
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - KEEP_MONTHS);
  const perPage = new Map<string | null, number>();
  const kept: { id: string; title: string; updatedAt: Date; page: string | null }[] = [];
  const drop: string[] = [];
  for (const { messages, annotation, ...s } of all) {
    const page = messages[0]?.page ?? null;
    if (annotation) {
      kept.push({ ...s, page });
      continue;
    }
    const n = (perPage.get(page) ?? 0) + 1;
    perPage.set(page, n);
    // A chat that is being answered right now stays
    if ((n > KEEP_PER_PAGE || s.updatedAt < cutoff) && !running.has(s.id)) drop.push(s.id);
    else kept.push({ ...s, page });
  }
  if (drop.length) await prisma.chatSession.deleteMany({ where: { id: { in: drop } } });
  return kept;
}

/** Recent chats, newest first; with `page`, only the chats started on that dashboard page. */
export async function listSessions(page?: string) {
  const kept = await pruneSessions();
  return page === undefined ? kept : kept.filter((s) => s.page === page);
}

export async function getSession(id: string) {
  const s = await prisma.chatSession.findUnique({
    where: { id },
    include: {
      messages: { orderBy: { id: "asc" } },
      annotation: { select: { id: true, scopeKey: true, quote: true } },
    },
  });
  if (!s) throw new AppError("Chat not found", 404);
  return { ...s, running: running.has(id) };
}
