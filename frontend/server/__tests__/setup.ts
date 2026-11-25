/**
 * Global test setup — runs before all test files.
 *
 * Sets minimal environment variables so Zod env validation passes in tests.
 * Tests should NOT depend on real external services (DB, Redis, etc.).
 */
import { config } from "dotenv";

// Set required env vars before any module imports (avoids Zod startup crash)
(process.env as Record<string, string>).NODE_ENV = "test"; // read-only in Next's types
process.env.ALLOWED_ORIGINS = "http://localhost:9121";
process.env.API_DOCS_ENABLED = "true";

// Fill in anything else (e.g. DATABASE_URL) from .env.example — never overrides the values above
config({ path: ".env.example", quiet: true });
