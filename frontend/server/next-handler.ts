import type { IncomingMessage, ServerResponse } from "node:http";
import { app } from "@server/app";

/**
 * Runs the Express app for one request from a Next.js Pages API route (pages/api/*). Pages API
 * routes get Node's req/res, which is what Express expects, so the routes, validation, error
 * handler and the chat's server-sent events work unchanged; locally under `pnpm dev`, and on
 * Vercel as a serverless function. Resolves when the response is done, so the function stays
 * alive for a streamed reply.
 */
export function expressHandler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  return new Promise((resolve) => {
    res.on("finish", resolve);
    res.on("close", resolve);
    app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
  });
}

