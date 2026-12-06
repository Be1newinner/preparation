import express from "express";
import helmet from "helmet";
import cors from "cors";
import pinoHttp from "pino-http";
import swaggerUi from "swagger-ui-express";
import { z } from "@server/lib/zod";
import { env } from "@server/config/env";
import { logger } from "@server/lib/logger";
import { getDbStatus } from "@server/lib/db";
import { buildOpenApiDocument, registry } from "@server/docs/openapi";
import { requestId } from "@server/middlewares/requestId";
import { apiRouter } from "@server/routes/index";
import { invalidateTags } from "@server/lib/cache";
import { invalidationTagsForMutation } from "@/lib/cache-tags";
import { errorHandler } from "@server/middlewares/errorHandler";
import { notFoundHandler } from "@server/middlewares/notFound";
import { asyncHandler } from "@server/middlewares/asyncHandler";

/**
 * The Express application, without a listening server.
 *
 * Next.js serves it from pages/api (locally under `pnpm dev`, on Vercel as a serverless
 * function); tests import it and drive it with Supertest. Routes:
 *   /api/v1/*        the prep API
 *   /api/health      health check (also /health, for tests and old scripts)
 *   /api/docs        Swagger UI (raw spec at /api/docs/openapi.json)
 */
export const app = express();

// ── Pre-request Middlewares ───────────────────────────────────────────────────
app.use(requestId); // Attaches X-Request-Id header to requests and responses
// HTTP request logging: method, URL, status and timing only. No headers: they carry the
// PREP_TOKEN (Authorization), the browser's Basic auth, cookies and Vercel's OIDC token,
// and on Vercel these logs are kept in the dashboard.
app.use(
  pinoHttp({
    logger,
    serializers: {
      req: (req: { id?: unknown; method?: string; url?: string }) => ({ id: req.id, method: req.method, url: req.url }),
      res: (res: { statusCode?: number }) => ({ statusCode: res.statusCode }),
    },
  })
);
app.use(helmet()); // Secure HTTP headers
app.use(
  cors({
    origin: env.ALLOWED_ORIGINS,
    credentials: true,
  })
);

// ── Request Parsing ───────────────────────────────────────────────────────────
// Whiteboards carry a whole Excalidraw scene (and any pasted images), so they get more room.
// Registered first: the general parser then sees the body is already read and skips it.
app.use("/api/v1/boards", express.json({ limit: "10mb" }));
app.use(express.json({ limit: "1mb" })); // Trial logs and learnings carry long markdown
app.use(express.urlencoded({ extended: true }));

// ── Health Check ──────────────────────────────────────────────────────────────
app.get(
  ["/health", "/api/health"],
  asyncHandler(async (_req, res) => {
    const db = await getDbStatus();
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: env.NODE_ENV,
      ...(db && { db }),
    });
  })
);

registry.registerPath({
  method: "get",
  path: "/api/health",
  tags: ["System"],
  summary: "Health check",
  responses: {
    200: {
      description: "Server is up",
      content: {
        "application/json": {
          schema: z.object({
            status: z.literal("ok"),
            timestamp: z.string().datetime(),
            uptime: z.number(),
            environment: z.string(),
            db: z.string().optional(),
          }),
        },
      },
    },
  },
});

// ── API Routes ────────────────────────────────────────────────────────────────
const MUTATION_METHODS = new Set(["POST", "PATCH", "PUT", "DELETE"]);
app.use("/api/v1", (req, res, next) => {
  if (!MUTATION_METHODS.has(req.method) || req.path.startsWith("/cache")) return next();
  const tags = invalidationTagsForMutation(req.path);
  if (tags.length === 0) return next();

  const origEnd = res.end.bind(res);
  let invalidated = false;
  res.end = ((...args: Parameters<typeof origEnd>) => {
    if (!invalidated && res.statusCode < 400) {
      invalidated = true;
      if (!res.headersSent) res.setHeader("X-Cache-Tags-Bumped", tags.join(","));
      void invalidateTags(tags).finally(() => origEnd(...args));
      return res;
    }
    return origEnd(...args);
  }) as typeof res.end;
  next();
});
app.use("/api/v1", apiRouter);

// ── API Docs (Swagger UI at /api/docs, raw spec at /api/docs/openapi.json) ────
if (env.API_DOCS_ENABLED) {
  const openApiDocument = buildOpenApiDocument();
  app.get("/api/docs/openapi.json", (_req, res) => {
    res.json(openApiDocument);
  });
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));
}

// ── 404 Handler ───────────────────────────────────────────────────────────────
app.use(notFoundHandler);

// ── Global Error Handler ──────────────────────────────────────────────────────
app.use(errorHandler);
