import { Router, type Request, type Response } from "express";
import { z } from "@server/lib/zod";
import { asyncHandler } from "@server/middlewares/asyncHandler";
import { validate } from "@server/middlewares/validate";
import { sendSuccess } from "@server/utils/response";
import { getTagVersions, invalidateTags } from "@server/lib/cache";
import { ALL_CACHE_TAGS, type CacheTag } from "@/lib/cache-tags";

export const cacheRouter = Router();

cacheRouter.get(
  "/versions",
  asyncHandler(async (_req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    sendSuccess(res, { versions: await getTagVersions() }, "Cache versions");
  })
);

const invalidateBody = z.object({
  tags: z.array(z.enum(ALL_CACHE_TAGS as unknown as [CacheTag, ...CacheTag[]])).optional(),
});

cacheRouter.post(
  "/invalidate",
  validate({ body: invalidateBody }),
  asyncHandler(async (req: Request, res: Response) => {
    const body = req.body as z.infer<typeof invalidateBody>;
    const tags = body.tags?.length ? body.tags : [...ALL_CACHE_TAGS];
    sendSuccess(res, { invalidated: tags, versions: await invalidateTags(tags) }, "Cache invalidated");
  })
);
