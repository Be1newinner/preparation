import { z } from "zod";

/**
 * Environment variable schema with Zod validation.
 *
 * All required env vars are validated at startup. If any are missing or invalid,
 * the server exits immediately with a clear error message (fail-fast pattern).
 *
 * To add a new env var:
 *   1. Add it to `envSchema` below
 *   2. Add it to `.env.example`
 *   3. Use it via `env.MY_VAR` throughout the app
 */
const envSchema = z
  .object({
    // Server
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().int().positive().default(9120),
    // Single-user app with no auth on the prep APIs: listen on this machine only
    HOST: z.string().default("127.0.0.1"),

    // Security — CORS (comma-separated list of allowed origins)
    ALLOWED_ORIGINS: z
      .string()
      .default("http://localhost:9121,http://localhost:3000")
      .transform((val) => val.split(",").map((o) => o.trim())),

    // API docs at /docs — defaults to on, except in production
    API_DOCS_ENABLED: z.enum(["true", "false"]).optional(),

    // Database — Postgres (local: docker compose up -d postgres at the repo root)
    DATABASE_URL: z
      .string()
      .regex(/^postgres(ql)?:\/\//, "DATABASE_URL must be a postgresql:// URL")
      .default("postgresql://prep:prep@127.0.0.1:5434/prep"),
    // Embedding model output size (768 = nomic-embed-text); must match vector(N) on Chunk.embedding
    EMBEDDING_DIM: z.coerce.number().int().positive().default(768),
    // Repo root: markdown is synced from here into documents (relative to backend/)
    CONTENT_ROOT: z.string().default(".."),
    // Document bodies, one file per document: <id>.md / <id>.json
    DOCUMENT_STORE_DIR: z.string().default("../db/jsons"),

    // HLD check in the dashboard: the local Claude Code CLI asks and grades (uses its own login)
    CLAUDE_BIN: z.string().default(`${process.env.HOME ?? ""}/.local/bin/claude`),
    CLAUDE_CONFIG_DIR: z.string().default(`${process.env.HOME ?? ""}/.gsb/config`),

    // ── Add your own vars below ──────────────────────────────────────────────
    // REDIS_URL: z.string().url("REDIS_URL must be a valid URL").optional(),
    // SMTP_HOST: z.string().optional(),
    // SMTP_PORT: z.coerce.number().optional(),
  })
  .transform((vars) => ({
    ...vars,
    API_DOCS_ENABLED: vars.API_DOCS_ENABLED
      ? vars.API_DOCS_ENABLED === "true"
      : vars.NODE_ENV !== "production",
  }));

// Parse & validate at module load time — crashes loudly if anything is wrong
const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("\n❌ Invalid or missing environment variables:\n");
  const errors = parsed.error.flatten().fieldErrors;
  Object.entries(errors).forEach(([field, messages]) => {
    console.error(`  ${field}: ${messages?.join(", ")}`);
  });
  console.error("\nCheck your .env file and compare with .env.example\n");
  process.exit(1);
}

export const env = parsed.data;

/** TypeScript type derived from the validated env schema */
export type Env = typeof env;
