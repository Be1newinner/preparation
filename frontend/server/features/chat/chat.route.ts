import { Router, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { AppError } from "@server/middlewares/errorHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import { errorResponse, jsonBody, registry, successResponse } from "@server/docs/openapi";
import { canExposeErrors } from "@/lib/auth";
import { CLAUDE_ACCOUNTS, CLAUDE_MODES, claudeSettings, setClaudeAccount, setClaudeMode } from "@server/lib/claude";
import { logger } from "@server/lib/logger";
import { refreshDashboards } from "@server/features/lara/lara.service";
import * as service from "./chat.service";

export const chatRouter = Router();

/**
 * Chat Routes — mounted at /api/v1/chat (the dashboard's "Ask Lara" panel)
 *
 * POST /stream          → { message, sessionId?, page?, voice? }: runs the Claude CLI in the project and
 *                         streams server-sent events: session · text · tool · done | error
 * GET  /sessions        → recent chats; ?page=/dsa/543 = only the chats started on that page.
 *                         Also deletes chats unused for 3 months or past a page's 10 newest
 * GET  /sessions/:id    → one chat's messages
 * GET  /account         → the header's Claude menu: mode (cli | api), which modes can be picked
 *                         here, and the two CLI logins (id, email) with the one in use
 * POST /account         → { account: "main" | "gsb" | "tsd" }: use that CLI login from the next call on
 * POST /mode            → { mode: "cli" | "api" }: how the graders reach Claude (local only: the
 *                         hosted app is always "api")
 */

const anchorBody = z.object({
  scopeKey: z.string().trim().min(1).max(300),
  quote: z.string().trim().min(1).max(2000),
  prefix: z.string().max(100).default(""),
  suffix: z.string().max(100).default(""),
});

const sendBody = z
  .object({
    message: z.string().trim().min(1).max(20_000),
    sessionId: z.string().uuid().optional(),
    page: z.string().max(200).optional(), // the dashboard path the student is on
    voice: z.boolean().optional(), // voice chat: the reply is read aloud
    cutOffAt: z.string().max(600).optional(), // voice chat: the last sentence of the previous reply the student heard before interrupting
    anchor: anchorBody.optional(),
    annotationId: z.string().trim().min(1).max(100).optional(),
  })
  .openapi("ChatSend");
const sessionParams = z.object({ id: z.string().uuid() });
const accountBody = z.object({ account: z.enum(CLAUDE_ACCOUNTS) }).openapi("ClaudeAccountSet");
const modeBody = z.object({ mode: z.enum(CLAUDE_MODES) }).openapi("ClaudeModeSet");

chatRouter.post(
  "/stream",
  validate({ body: sendBody }),
  async (req: Request, res: Response) => {
    // no-transform: the app's gzip middleware leaves the stream alone (it would buffer it)
    res.set({ "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" });
    res.flushHeaders();
    const send = (e: service.ChatEvent) => res.write(`data: ${JSON.stringify(e)}\n\n`);
    // Closing the panel (or Stop) closes the request: stop the CLI too
    const abort = new AbortController();
    res.on("close", () => {
      if (!res.writableFinished) abort.abort();
    });
    const body = req.body as z.infer<typeof sendBody>;
    let recorded = false;
    try {
      await service.runChat(
        body,
        (e) => {
          if (e.type === "tool" && e.summary.startsWith("chat-write.sh")) recorded = true;
          send(e);
        },
        abort.signal
      );
    } catch (e) {
      logger.error({ err: e }, "💥 Chat stream error");
      const explain = canExposeErrors(req.headers.authorization);
      const message = e instanceof AppError ? e.message : explain && e instanceof Error ? e.message : "Something went wrong";
      send({ type: "error", message });
    }
    if (recorded && body.voice) refreshDashboards(); // Lara's app sent it: the panel, which reloads by itself, didn't
    res.end();
  }
);

chatRouter.get(
  "/sessions",
  asyncHandler(async (req: Request, res: Response) => {
    const page = typeof req.query.page === "string" ? req.query.page : undefined;
    sendSuccess(res, await service.listSessions(page), "Chats");
  })
);
chatRouter.get(
  "/sessions/:id",
  validate({ params: sessionParams }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.getSession(String(req.params.id)), "Chat");
  })
);

chatRouter.get("/account", asyncHandler(async (_req, res) => void sendSuccess(res, await claudeSettings(), "Claude settings")));
chatRouter.post(
  "/account",
  validate({ body: accountBody }),
  asyncHandler(async (req: Request, res: Response) => {
    await setClaudeAccount((req.body as z.infer<typeof accountBody>).account);
    sendSuccess(res, await claudeSettings(), "Claude account set");
  })
);
chatRouter.post(
  "/mode",
  validate({ body: modeBody }),
  asyncHandler(async (req: Request, res: Response) => {
    await setClaudeMode((req.body as z.infer<typeof modeBody>).mode);
    sendSuccess(res, await claudeSettings(), "Claude mode set");
  })
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["Chat"];
const any = z.any();
registry.registerPath({ method: "post", path: "/api/v1/chat/stream", tags, summary: "Send a message (server-sent events)", request: { body: jsonBody(sendBody) }, responses: { 200: { description: "text/event-stream" } } });
registry.registerPath({ method: "get", path: "/api/v1/chat/sessions", tags, summary: "Recent chats (optionally of one page); prunes old ones", request: { query: z.object({ page: z.string().optional() }) }, responses: { 200: successResponse(any, "Chats") } });
registry.registerPath({ method: "get", path: "/api/v1/chat/sessions/{id}", tags, summary: "One chat", request: { params: sessionParams }, responses: { 200: successResponse(any, "Chat"), 404: errorResponse("Not found") } });
registry.registerPath({ method: "get", path: "/api/v1/chat/account", tags, summary: "Claude settings: mode, CLI logins and the one in use", responses: { 200: successResponse(any, "Claude settings") } });
registry.registerPath({ method: "post", path: "/api/v1/chat/account", tags, summary: "Choose the Claude login", request: { body: jsonBody(accountBody) }, responses: { 200: successResponse(any, "Claude account set") } });
registry.registerPath({ method: "post", path: "/api/v1/chat/mode", tags, summary: "Choose how the graders reach Claude (CLI or API key)", request: { body: jsonBody(modeBody) }, responses: { 200: successResponse(any, "Claude mode set"), 400: errorResponse("Mode not available here") } });
