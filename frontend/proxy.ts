import { NextResponse, type NextRequest } from "next/server";

/**
 * Locks the whole app (dashboard + /api) when PREP_TOKEN is set, which it must be on Vercel: the
 * prep API has no accounts, so without this anyone with the URL could read and change the data.
 *
 *   Browser: HTTP Basic auth prompt; any user name, PREP_TOKEN as the password. The browser then
 *            sends it with every page, server action and fetch on this site.
 *   Scripts and the dashboard's own server calls: `Authorization: Bearer <PREP_TOKEN>`.
 *
 * Locally PREP_TOKEN is unset and the dev server listens on 127.0.0.1 only, as before.
 */
export function proxy(request: NextRequest) {
  const token = process.env.PREP_TOKEN;
  if (!token) return NextResponse.next();

  const auth = request.headers.get("authorization") ?? "";
  if (auth.startsWith("Bearer ") && same(auth.slice(7), token)) return NextResponse.next();
  if (auth.startsWith("Basic ")) {
    let decoded = "";
    try {
      decoded = atob(auth.slice(6));
    } catch {
      // malformed header: falls through to 401
    }
    const password = decoded.slice(decoded.indexOf(":") + 1);
    if (decoded.includes(":") && same(password, token)) return NextResponse.next();
  }

  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Prep", charset="UTF-8"' },
  });
}

/** Constant-time string compare, so the token can't be guessed from response times. */
function same(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export const config = {
  // Everything except Next's static assets
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
