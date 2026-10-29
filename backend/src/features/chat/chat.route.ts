import { Router, type Request, type Response } from "express";
import { z } from "@/lib/zod.js";
import { asyncHandler } from "@/middlewares/asyncHandler.js";
import { AppError } from "@/middlewares/errorHandler.js";
import { validate } from "@/middlewares/validate.js";
import { sendSuccess } from "@/utils/response.js";
import { errorResponse, jsonBody, registry, successResponse } from "@/docs/openapi.js";
import * as service from "./chat.service.js";

export const chatRouter = Router();

/**
 * Chat Routes — mounted at /api/v1/chat (the dashboard's "Ask Claude" panel)
 *
 * POST /stream          → { message, sessionId?, page? }: runs the Claude CLI in the project and
 *                         streams server-sent events: session · text · tool · done | error
 * GET  /sessions        → recent chats
 * GET  /sessions/:id    → one chat's messages
 */

const sendBody = z
  .object({
    message: z.string().trim().min(1).max(20_000),
    sessionId: z.string().uuid().optional(),
    page: z.string().max(200).optional(), // the dashboard path the student is on
  })
  .openapi("ChatSend");
const sessionParams = z.object({ id: z.string().uuid() });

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
    try {
      await service.runChat(req.body as z.infer<typeof sendBody>, send, abort.signal);
    } catch (e) {
      send({ type: "error", message: e instanceof AppError ? e.message : "Something went wrong" });
    }
    res.end();
  }
);

chatRouter.get("/sessions", asyncHandler(async (_req, res) => void sendSuccess(res, await service.listSessions(), "Chats")));
chatRouter.get(
  "/sessions/:id",
  validate({ params: sessionParams }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.getSession(String(req.params.id)), "Chat");
  })
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["Chat"];
const any = z.any();
registry.registerPath({ method: "post", path: "/api/v1/chat/stream", tags, summary: "Send a message (server-sent events)", request: { body: jsonBody(sendBody) }, responses: { 200: { description: "text/event-stream" } } });
registry.registerPath({ method: "get", path: "/api/v1/chat/sessions", tags, summary: "Recent chats", responses: { 200: successResponse(any, "Chats") } });
registry.registerPath({ method: "get", path: "/api/v1/chat/sessions/{id}", tags, summary: "One chat", request: { params: sessionParams }, responses: { 200: successResponse(any, "Chat"), 404: errorResponse("Not found") } });
