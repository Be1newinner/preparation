import { NextResponse, type NextRequest } from "next/server";
import { hasValidPrepToken, lockMissing } from "@/lib/auth";

/**
 * Locks the whole app (dashboard + /api) when PREP_TOKEN is set, which it must be on Vercel: the
 * prep API has no accounts, so without this anyone with the URL could read and change the data.
 *
 *   Browser: HTTP Basic auth prompt; any user name, PREP_TOKEN as the password. The browser then
 *            sends it with every page, server action and fetch on this site.
 *   Scripts and the dashboard's own server calls: `Authorization: Bearer <PREP_TOKEN>`.
 *
 * Locally PREP_TOKEN is unset and the dev server listens on 127.0.0.1 only, as before.
 * On Vercel a missing PREP_TOKEN shuts the app (503) instead of leaving it open.
 */
export function proxy(request: NextRequest) {
  if (lockMissing()) {
    return new NextResponse("PREP_TOKEN is not set: the app stays locked until it is.", { status: 503 });
  }
  const token = process.env.PREP_TOKEN;
  if (!token) return NextResponse.next();

  if (hasValidPrepToken(request.headers.get("authorization"), token)) {
    return NextResponse.next();
  }

  return new NextResponse("Authentication required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Prep", charset="UTF-8"' },
  });
}

export const config = {
  // Everything except Next's static assets
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
