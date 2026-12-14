import { apiBase } from "@/lib/server-url";

/**
 * HTTP client for the prep API (/api/v1, Express served by the Next app on Vercel).
 *
 * Every request carries `Authorization: Bearer <PREP_TOKEN>`, the same header the dashboard's
 * server code and the scripts send; frontend/proxy.ts checks it on every path. Responses use
 * one envelope: { success, message, data }.
 */

export type ApiErrorKind =
  /** The site refused the password (proxy.ts answered 401). */
  | "auth"
  /** Vercel's own Deployment Protection stopped the request before it reached the app. */
  | "protected"
  /** No network, DNS failure, TLS failure or a timeout. */
  | "network"
  /** Any other error the API returned. */
  | "http";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public kind: ApiErrorKind,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const isAuthError = (e: unknown): e is ApiError => e instanceof ApiError && e.kind === "auth";

export interface ClientConfig {
  origin: string;
  token: string;
  fetch?: typeof fetch;
}

/** Reads take a few seconds at most; Claude's graders can take a minute or two (maxDuration 300 s). */
export const READ_TIMEOUT_MS = 30_000;
export const WRITE_TIMEOUT_MS = 180_000;

type Envelope<T> = { success?: boolean; data?: T; message?: string };

function parseJson(text: string): unknown {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

/** Turns a failed response into an ApiError with a message worth showing on a phone. */
export function errorFromResponse(status: number, wwwAuthenticate: string | null, text: string): ApiError {
  const json = parseJson(text) as Envelope<unknown> | null;
  if (status === 401) {
    // proxy.ts sends `WWW-Authenticate: Basic realm="Prep"`; Vercel's protection page doesn't
    if (wwwAuthenticate && /realm="?Prep/i.test(wwwAuthenticate)) {
      return new ApiError("The password was not accepted. It may have been changed.", 401, "auth");
    }
    return new ApiError(
      "Vercel's Deployment Protection blocked the request. Use your production address, or allow it in Vercel's settings.",
      401,
      "protected",
    );
  }
  const message =
    (json && typeof json.message === "string" && json.message) ||
    (text && !text.trimStart().startsWith("<") ? text.slice(0, 300) : "") ||
    `The server answered HTTP ${status}.`;
  return new ApiError(message, status, "http");
}

export function createClient({ origin, token, fetch: fetchImpl = fetch }: ClientConfig) {
  const base = apiBase(origin);

  async function request<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    if (!path.startsWith("/")) throw new Error(`API path must start with "/": ${path}`);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), method === "GET" ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetchImpl(`${base}${path}`, {
        method,
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        signal: controller.signal,
      });
    } catch (e) {
      const aborted = (e as { name?: string } | null)?.name === "AbortError";
      throw new ApiError(
        aborted ? "The server took too long to answer. Try again." : "Can't reach the server. Check your connection.",
        0,
        "network",
      );
    } finally {
      clearTimeout(timeout);
    }

    const text = await res.text().catch(() => "");
    if (!res.ok) throw errorFromResponse(res.status, res.headers.get("www-authenticate"), text);
    const json = parseJson(text) as Envelope<T> | null;
    if (!json || json.success !== true) {
      throw new ApiError(json?.message || "The server sent an answer the app couldn't read.", res.status, "http");
    }
    return json.data as T;
  }

  return {
    get: <T>(path: string) => request<T>("GET", path),
    post: <T>(path: string, body: unknown = {}) => request<T>("POST", path, body),
  };
}

export type ApiClient = ReturnType<typeof createClient>;
