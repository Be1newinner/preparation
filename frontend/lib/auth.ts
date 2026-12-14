/** Constant-time string compare so tokens cannot be inferred from response timing. */
export function constantTimeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

/**
 * Verifies an incoming `Authorization` header (`Bearer <token>` or `Basic <base64(user:token)>`)
 * against `PREP_TOKEN`.
 */
export function hasValidPrepToken(authHeader: string | null | undefined, token = process.env.PREP_TOKEN): boolean {
  if (!token || !authHeader) return false;
  if (authHeader.startsWith("Bearer ")) {
    return constantTimeEqual(authHeader.slice(7), token);
  }
  if (authHeader.startsWith("Basic ")) {
    let decoded = "";
    try {
      decoded = atob(authHeader.slice(6));
    } catch {
      return false;
    }
    const colon = decoded.indexOf(":");
    return colon >= 0 && constantTimeEqual(decoded.slice(colon + 1), token);
  }
  return false;
}

/**
 * True when the app runs on Vercel without PREP_TOKEN. The lock then fails closed: every request
 * is refused until the token is set, instead of the whole app (data and graders) being open.
 */
export function lockMissing(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.VERCEL) && !env.PREP_TOKEN;
}

/**
 * Full error details (messages, stacks) are shown in development, or in production
 * only after the caller has authenticated with `PREP_TOKEN`.
 */
export function canExposeErrors(authHeader?: string | null): boolean {
  if (process.env.NODE_ENV === "development") return true;
  return hasValidPrepToken(authHeader, process.env.PREP_TOKEN);
}
