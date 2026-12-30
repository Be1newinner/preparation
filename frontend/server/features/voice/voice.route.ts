import express, { Router, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { AppError } from "@server/middlewares/errorHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import { errorResponse, jsonBody, registry, successResponse } from "@server/docs/openapi";
import * as service from "./voice.service";

export const voiceRouter = Router();

/**
 * Voice Routes — mounted at /api/v1/voice (the dashboard's "Voice chat"; local only)
 *
 * GET  /status      → { ready, progress: { loaded, total } | null }: progress = first-time download
 * POST /warm        → starts the speech helper; answers when it is ready
 * POST /transcribe  → body: 16 kHz mono 16-bit PCM (application/octet-stream) → { text }
 * POST /speak       → { text } (one sentence) → audio/wav
 */
const speakBody = z.object({ text: z.string().trim().min(1).max(600) }).openapi("VoiceSpeak");

voiceRouter.get("/status", (_req, res) => void sendSuccess(res, service.status(), "Voice status"));
voiceRouter.post(
  "/warm",
  asyncHandler(async (_req, res) => {
    await service.warm();
    sendSuccess(res, service.status(), "Voice ready");
  })
);
voiceRouter.post(
  "/transcribe",
  express.raw({ type: "application/octet-stream", limit: "12mb" }), // ~6 minutes
  asyncHandler(async (req: Request, res: Response) => {
    const pcm: unknown = req.body;
    if (!Buffer.isBuffer(pcm) || pcm.length < 2 || pcm.length % 2) throw new AppError("Send 16-bit PCM audio", 400);
    sendSuccess(res, { text: await service.transcribe(pcm) }, "Transcript");
  })
);
voiceRouter.post(
  "/speak",
  validate({ body: speakBody }),
  asyncHandler(async (req: Request, res: Response) => {
    const gone = new AbortController();
    res.on("close", () => !res.writableFinished && gone.abort()); // interrupted: don't record it for nobody
    const wav = await service.speak((req.body as z.infer<typeof speakBody>).text, gone.signal).catch((e) => {
      if (gone.signal.aborted) return null;
      throw e;
    });
    if (wav) res.set({ "Content-Type": "audio/wav", "Cache-Control": "no-store" }).send(wav);
  })
);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────────
const tags = ["Voice"];
const any = z.any();
registry.registerPath({ method: "get", path: "/api/v1/voice/status", tags, summary: "Is the speech helper ready; download progress", responses: { 200: successResponse(any, "Voice status") } });
registry.registerPath({ method: "post", path: "/api/v1/voice/warm", tags, summary: "Start the speech helper and wait for it", responses: { 200: successResponse(any, "Voice ready"), 503: errorResponse("Not available here") } });
registry.registerPath({ method: "post", path: "/api/v1/voice/transcribe", tags, summary: "Speech to text (16 kHz mono 16-bit PCM body)", responses: { 200: successResponse(any, "Transcript"), 400: errorResponse("Not PCM audio") } });
registry.registerPath({ method: "post", path: "/api/v1/voice/speak", tags, summary: "One sentence to speech", request: { body: jsonBody(speakBody) }, responses: { 200: { description: "audio/wav" } } });
