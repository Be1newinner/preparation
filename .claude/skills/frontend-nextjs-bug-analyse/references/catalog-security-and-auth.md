# F. Security, auth and sessions

Frontend security bugs in a Next.js app are often server bugs in disguise, because Server Components, Server Actions, Route Handlers and the proxy all run on the server. Treat every one of these as high or critical severity until shown otherwise. When you find one, report it plainly and don't write exploit code beyond what's needed to show the issue exists.

Before anything else, **check the installed `next` and `react` versions against current security advisories.** Several critical advisories in 2025 affected the middleware layer and React Server Components; running a patched version is the first fix.

## Contents

- F1–F3 Authorization
- F4–F5 Injection
- F6–F8 Secrets and data exposure
- F9–F12 Requests, cookies and headers
- F13–F17 Other

---

## Authorization

### F1. Server Actions without auth checks
- **Symptoms:** any visitor can call an action that changes data; actions work for logged-out users.
- **Detect:** every function in a `"use server"` file or with an inline `"use server"`; check for a session check and permission check inside each one.
- **Causes:** assuming an action is private because the button is only shown to admins. Every Server Action is a public POST endpoint that can be called directly.
- **Fix:** authenticate and authorize inside every action (or a shared wrapper all actions use); validate input with a schema; return minimal errors.

### F2. Auth only in the proxy (middleware) or layout
- **Symptoms:** protected data reachable through a direct request to a Route Handler, a Server Action, or a page segment the layout check didn't cover.
- **Detect:** auth logic only in `middleware.ts`/`proxy.ts` or a layout; data functions that don't check the user.
- **Causes:** treating the proxy as a security boundary. A 2025 advisory allowed the middleware check to be skipped entirely on unpatched versions, and layouts don't re-run on every navigation.
- **Fix:** keep the proxy for redirects and cheap checks; enforce authorization in a data access layer that every page, action and handler uses; keep Next.js patched.

### F3. IDOR (accessing other users' objects by ID)
- **Symptoms:** changing `/invoices/123` to `/invoices/124` shows another customer's invoice; an action deletes any ID it receives.
- **Detect:** data queries by ID without an ownership or tenant filter.
- **Causes:** checking that the user is logged in but not that they own the object.
- **Fix:** scope every query by user or tenant (`where: { id, ownerId: session.userId }`); return 404 rather than 403 where existence shouldn't leak.

---

## Injection

### F4. XSS (cross-site scripting)
- **Symptoms:** user content runs scripts; strange popups; session theft reports.
- **Detect:** `rg "dangerouslySetInnerHTML|innerHTML|insertAdjacentHTML|document.write"`; `href`/`src` built from user input (`javascript:` URLs); markdown or rich text rendered as HTML; JSON embedded in `<script>` tags without escaping `<`; user content in `eval`, `new Function` or `setTimeout` strings.
- **Causes:** bypassing React's escaping.
- **Fix:** avoid raw HTML; sanitize with DOMPurify (or a server-side equivalent) when you must render it; allow only `http:`, `https:` and `mailto:` URLs from users; escape JSON for script tags; add a Content Security Policy.

### F5. Open redirects
- **Symptoms:** `?next=https://evil.example` after login sends users to another site.
- **Detect:** `redirect(searchParams.next)`, `router.push(returnTo)` without validation.
- **Causes:** trusting a return URL.
- **Fix:** allow only relative paths that start with a single `/` (reject `//` and backslashes), or a fixed list.

---

## Secrets and data exposure

### F6. Secrets in the client bundle
- **Symptoms:** API keys visible in the browser's Sources panel or in page HTML.
- **Detect:** search the built `.next/static` output for key prefixes; review every `NEXT_PUBLIC_` variable; search for server keys imported in client files.
- **Causes:** `NEXT_PUBLIC_` prefixes on private keys (they are inlined into client code); server modules imported into client components.
- **Fix:** keep secrets without `NEXT_PUBLIC_`; add `import "server-only"` to modules that touch secrets; rotate any key that shipped.

### F7. Too much data sent to the client
- **Symptoms:** the RSC payload or props include password hashes, emails of other users, internal flags or full records.
- **Detect:** view source and search the `__next_f` payload; inspect props passed to Client Components; inspect Route Handler JSON.
- **Causes:** passing whole database objects across the server–client boundary.
- **Fix:** map to explicit DTOs with only the needed fields; use React's taint APIs (`experimental_taintObjectReference`, `experimental_taintUniqueValue`) where enabled as a safety net.

### F8. Leaky errors and source maps
- **Symptoms:** stack traces, SQL or internal paths shown to users; public source maps reveal server logic.
- **Detect:** trigger errors in production; check whether `.map` files are publicly served; check API error bodies.
- **Causes:** returning raw errors; `productionBrowserSourceMaps` enabled without restricting access.
- **Fix:** log details on the server and show generic messages with an error ID (Next.js shows a `digest` for server errors); upload source maps to your error tracker instead of serving them publicly.

---

## Requests, cookies and headers

### F9. CSRF
- **Symptoms:** another site can trigger state changes for a logged-in user.
- **Detect:** custom Route Handlers that mutate on POST/PUT/DELETE with cookie auth and no origin or token check; GET handlers that change data; `serverActions.allowedOrigins` set too broadly.
- **Causes:** Server Actions compare the `Origin` and `Host` headers, but custom Route Handlers don't do this for you.
- **Fix:** never mutate on GET; check `Origin` in custom mutating handlers or use CSRF tokens; `SameSite=Lax` or `Strict` cookies; keep `allowedOrigins` narrow.

### F10. Cookie and session bugs
- **Symptoms:** "Cookies can only be modified in a Server Action or Route Handler"; users logged out randomly; sessions not ending at logout; login works locally but not in production; cookie too large errors (431).
- **Detect:** `cookies().set()` called from a Server Component; cookie attributes (`Secure`, `HttpOnly`, `SameSite`, `Domain`, `Path`); token sizes; logout that only clears client state.
- **Causes:** setting cookies during rendering; `Secure` cookies on HTTP localhost or missing `Secure` in production; `SameSite=None` without `Secure`; domain mismatches between environments; huge JWTs.
- **Fix:** set cookies in Server Actions, Route Handlers or the proxy; `HttpOnly; Secure; SameSite=Lax` by default; keep sessions small (store an ID); invalidate sessions server-side at logout.

### F11. Authenticated pages cached
- See B3. Authenticated responses must not be shared-cached by Next.js or a CDN.

### F12. Overly broad image or fetch permissions
- **Symptoms:** the image optimizer fetches arbitrary URLs (costs, and a server-side request forgery risk); a Route Handler proxies any URL.
- **Detect:** `remotePatterns` with `hostname: "**"`; handlers that `fetch(req.query.url)`.
- **Causes:** convenience settings.
- **Fix:** list exact hosts and paths; validate and allow-list proxied URLs; never let users choose internal addresses.

### F13. Missing security headers
- **Symptoms:** the app can be framed (clickjacking), scripts from anywhere load, browsers sniff content types.
- **Detect:** `curl -I` the site; check `Content-Security-Policy`, `frame-ancestors` or `X-Frame-Options`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.
- **Causes:** not configured.
- **Fix:** set headers in `next.config` `headers()` or the proxy; use a nonce-based CSP (generated per request in the proxy) when inline scripts are needed.

---

## Other

### F14. Tokens in `localStorage`
- **Symptoms:** any XSS can steal sessions.
- **Detect:** `localStorage.setItem("token", ...)`.
- **Causes:** single-page app habits.
- **Fix:** use `HttpOnly` cookies for session tokens.

### F15. `postMessage` without origin checks
- **Symptoms:** any page can send messages your app acts on.
- **Detect:** `addEventListener("message", ...)` without `event.origin` checks; `postMessage(data, "*")` with sensitive data.
- **Causes:** trusting all senders.
- **Fix:** check `event.origin` against an allow-list; send to a specific target origin.

### F16. No rate limiting on sensitive actions
- **Symptoms:** brute-force logins, spam sign-ups, cost spikes from AI or email endpoints.
- **Detect:** login, sign-up, password reset, contact forms and expensive actions without limits.
- **Causes:** not considered.
- **Fix:** rate-limit by IP and account at the edge or in the action; add bot protection where appropriate.

### F17. Vulnerable or tampered dependencies
- **Symptoms:** audit warnings; unexpected network calls from packages.
- **Detect:** `npm audit` (or the package manager's equivalent), GitHub advisories, lockfile diffs in PRs.
- **Causes:** outdated packages, typosquatted packages.
- **Fix:** keep `next`, `react` and `react-dom` patched first; review new dependencies; pin with a lockfile.
