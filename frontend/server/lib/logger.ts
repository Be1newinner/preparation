import pino from "pino";

const isDev = process.env.NODE_ENV === "development";
const isTest = process.env.NODE_ENV === "test";

/**
 * Global Pino logger instance: structured JSON (Vercel's function logs keep it as is).
 * Silent during tests unless LOG_LEVEL is set. No pino-pretty transport: it runs in a worker
 * thread, which doesn't survive Next's bundling; pipe through `pino-pretty` to read it nicely.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL || (isTest ? "silent" : isDev ? "debug" : "info"),
});
