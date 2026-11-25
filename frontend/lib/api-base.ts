/**
 * Where the dashboard's server code reaches the prep API (server/, served by this same Next app
 * from pages/api), and the headers it sends. Server-only: the token never reaches the browser.
 *
 *   local:  http://127.0.0.1:9121/api/v1 (the dev server itself)
 *   Vercel: the production domain in production, else this deployment's URL
 *   API_URL overrides both.
 */
function apiUrl(): string {
  if (process.env.API_URL) return process.env.API_URL;
  if (process.env.VERCEL) {
    const host =
      process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? process.env.VERCEL_PROJECT_PRODUCTION_URL
        : process.env.VERCEL_URL;
    return `https://${host}/api/v1`;
  }
  return `http://127.0.0.1:${process.env.PORT ?? 9121}/api/v1`;
}

export const API_URL = apiUrl();

/**
 * PREP_TOKEN (set on Vercel) locks the app: proxy.ts lets a request in only with it. Server-side
 * calls send it as a bearer token. On a protected preview deployment, Vercel's automation bypass
 * secret gets the call past Deployment Protection too.
 */
export function apiHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  if (process.env.PREP_TOKEN) headers.Authorization = `Bearer ${process.env.PREP_TOKEN}`;
  if (process.env.VERCEL_AUTOMATION_BYPASS_SECRET) headers["x-vercel-protection-bypass"] = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  return headers;
}
