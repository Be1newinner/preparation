import { Router, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import * as service from "./reminders.service";

export const remindersRouter = Router();

/**
 * Reminder Routes — mounted at /api/v1/reminders (the draggable popup stack on every page)
 *
 * GET  /next   → the pinned stack: the same (up to) 3 unread items until each is OK'd + progress
 * POST /read   → { key } OK pressed: read until the next cycle; frees its slot for a new card
 * POST /skip   → { key } SKIP pressed: stays pinned, listed under "skipped today" until read
 * GET  /skipped → the pinned cards skipped today (the header button; at most 3)
 * PUT  /quick  → { key, text } the one-line version the card shows first (max 200 chars)
 * GET  /all    → every item with its read flag
 * POST /notes  → { title, bodyMd } a term or fact to remind about (joins the stack)
 */

const keyBody = z.object({ key: z.string().regex(/^(dsa|lld|hld|fsd|note):\d+$/) });
const noteBody = z.object({ title: z.string().min(1), bodyMd: z.string().min(1) });

remindersRouter.get(
  "/next",
  asyncHandler(async (_req: Request, res: Response) => {
    sendSuccess(res, await service.nextStack(), "Reminder stack");
  })
);
remindersRouter.post(
  "/read",
  validate({ body: keyBody }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.markRead((req.body as { key: string }).key), "Marked read");
  })
);
remindersRouter.post(
  "/skip",
  validate({ body: keyBody }),
  asyncHandler(async (req: Request, res: Response) => {
    sendSuccess(res, await service.skip((req.body as { key: string }).key), "Skipped");
  })
);
remindersRouter.get(
  "/skipped",
  asyncHandler(async (_req: Request, res: Response) => {
    sendSuccess(res, await service.skippedToday(), "Skipped today");
  })
);
remindersRouter.put(
  "/quick",
  validate({ body: keyBody.extend({ text: z.string().min(5).max(200) }) }),
  asyncHandler(async (req: Request, res: Response) => {
    const b = req.body as { key: string; text: string };
    sendSuccess(res, await service.setQuick(b.key, b.text), "Quick text saved");
  })
);
remindersRouter.get(
  "/all",
  asyncHandler(async (_req: Request, res: Response) => {
    sendSuccess(res, await service.listAll(), "Reminders");
  })
);
remindersRouter.post(
  "/notes",
  validate({ body: noteBody }),
  asyncHandler(async (req: Request, res: Response) => {
    const b = req.body as { title: string; bodyMd: string };
    sendSuccess(res, await service.addNote(b.title, b.bodyMd), "Note added", 201);
  })
);
remindersRouter.post(
  "/migrate-urls",
  asyncHandler(async (_req: Request, res: Response) => {
    const changed = await service.migrateNoteUrls();
    sendSuccess(res, { changed }, `Migrated ${changed} note(s)`);
  })
);
