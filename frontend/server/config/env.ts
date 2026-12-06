import { z } from "zod";

/**
 * Environment variables for the prep API (server/), validated once at first import.
 *
 * The API runs inside the Next.js app: locally under `pnpm dev` (one process on :9121), and on
 * Vercel as a serverless function (pages/api/*). Next loads `.env` / `.env.local` from frontend/.
 *
 * To add a new env var: add it to `envSchema`, to `.env.example`, and use `env.MY_VAR`.
 */
const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

    // Security — CORS (comma-separated list of allowed origins). The dashboard is same-origin.
    ALLOWED_ORIGINS: z
      .string()
      .default("http://localhost:9121,http://127.0.0.1:9121")
      .transform((val) => val.split(",").map((o) => o.trim())),

    // API docs at /api/docs — defaults to on, except in production
    API_DOCS_ENABLED: z.enum(["true", "false"]).optional(),

    // Database — hosted Postgres (Prisma Postgres). Required: there is no local database.
    DATABASE_URL: z
      .string()
      .regex(/^postgres(ql)?:\/\//, "DATABASE_URL must be a postgresql:// URL"),
    // Embedding model output size (768 = nomic-embed-text); must match vector(N) on Chunk.embedding
    EMBEDDING_DIM: z.coerce.number().int().positive().default(768),
    // Repo root: markdown is synced from here into documents (relative to frontend/). Local only.
    CONTENT_ROOT: z.string().default(".."),

    // Claude, CLI mode (local only): the Claude Code CLI asks and grades with its own login
    CLAUDE_BIN: z.string().default(`${process.env.HOME ?? ""}/.local/bin/claude`),
    CLAUDE_CONFIG_DIR: z.string().default(`${process.env.HOME ?? ""}/.gsb/config`),
    CLAUDE_TSD_CONFIG_DIR: z.string().default(`${process.env.HOME ?? ""}/.tsd/config`),

    // Claude, API mode (always on Vercel; a choice locally): the graders call the Anthropic API
    ANTHROPIC_API_KEY: z.string().optional(),
    ANTHROPIC_MODEL: z.string().default("claude-opus-5-5"),

    // Set on Vercel by the platform. Hosted = no CLI, no repo, no systemd.
    VERCEL: z.string().optional(),
  })
  .transform((vars) => ({
    ...vars,
    API_DOCS_ENABLED: vars.API_DOCS_ENABLED
      ? vars.API_DOCS_ENABLED === "true"
      : vars.NODE_ENV !== "production",
    /** Running on Vercel: features that need this machine (CLI, repo, systemd) are off. */
    HOSTED: Boolean(vars.VERCEL),
  }));

// Parse & validate at module load time. Throws (instead of exiting) so a serverless function
// reports a clear 500 rather than dying, and `next build` never runs it.
const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const errors = parsed.error.flatten().fieldErrors;
  const lines = Object.entries(errors).map(([field, messages]) => `  ${field}: ${messages?.join(", ")}`);
  throw new Error(`Invalid or missing environment variables:\n${lines.join("\n")}\nCheck frontend/.env against .env.example`);
}

export const env = parsed.data;

/** TypeScript type derived from the validated env schema */
export type Env = typeof env;
