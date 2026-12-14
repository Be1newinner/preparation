import Constants from "expo-constants";

/**
 * The address of the Prep web app the phone talks to, e.g. https://my-prep.vercel.app.
 * The API lives under <origin>/api/v1, exactly as the web dashboard and scripts use it.
 */

export type ServerUrlResult = { ok: true; origin: string } | { ok: false; error: string };

/**
 * Returns the pre-configured Prep site address from `EXPO_PUBLIC_SITE_URL` in `.env` or
 * `expo.extra.apiBaseUrl` in `app.json` / `app.config.ts`, or `""` when none is set.
 */
export function configuredSiteUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_SITE_URL?.trim();
  if (fromEnv) return fromEnv;
  const fromExtra = (Constants.expoConfig?.extra as { apiBaseUrl?: unknown } | undefined)?.apiBaseUrl;
  return typeof fromExtra === "string" ? fromExtra.trim() : "";
}

/** Hosts where plain http is allowed: this machine or a phone on the same home network. */
function isLocalHost(host: string): boolean {
  if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".local")) return true;
  const m = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

/**
 * Accepts what people paste: "my-prep.vercel.app", "https://my-prep.vercel.app/", or a URL that
 * already ends in /api/v1. Returns the bare origin. The password travels in every request, so
 * anything but a local address must use https.
 */
export function normalizeServerUrl(input: string): ServerUrlResult {
  let raw = input.trim();
  if (!raw) return { ok: false, error: "Enter the address of your Prep site." };
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = `https://${raw}`;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, error: "That doesn't look like a web address." };
  }
  // React Native's URL polyfill doesn't always throw on junk, so check the parts too
  const host = url.hostname.toLowerCase();
  if (!host || /\s/.test(host) || !/^[a-z0-9.-]+$/.test(host)) {
    return { ok: false, error: "That doesn't look like a web address." };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { ok: false, error: "Use an https:// address." };
  }
  if (url.protocol === "http:" && !isLocalHost(host)) {
    return { ok: false, error: "Use https:// so your password isn't sent in the clear." };
  }
  if (url.username || url.password) {
    return { ok: false, error: "Leave the password out of the address; enter it below." };
  }
  const port = url.port ? `:${url.port}` : "";
  return { ok: true, origin: `${url.protocol}//${host}${port}` };
}

/** <origin>/api/v1 */
export const apiBase = (origin: string) => `${origin}/api/v1`;
