# B. Data fetching, caching, mutations and routing

Bugs in where data comes from, how long it lives, how it updates, and how the router moves between pages. Caching behavior changed between Next.js 14, 15 and 16, so always check the installed version and its bundled docs before deciding what "should" happen.

## Contents

- B1–B8 Caching and revalidation
- B9–B14 Fetching and races
- B15–B19 Server Actions and mutations
- B20–B28 Routing and navigation

---

## Caching and revalidation

Next.js has several layers: the request-level memoization of `fetch`/`React.cache`, the data cache (`fetch` cache, `unstable_cache`, `"use cache"`), the full-route cache (prerendered HTML and RSC payload), the client router cache (RSC payloads kept in the browser), plus any CDN in front. A stale-data bug lives in one of these; find which before changing anything.

### B1. Data is stale after it changed
- **Symptoms:** a record edited in the database or CMS still shows the old value; refreshing doesn't help, or helps only sometimes.
- **Detect:** check whether the route is static (build output marks routes as static or dynamic); check `fetch` options, `"use cache"`, `revalidate` exports and CDN `Cache-Control`; test with `next build && next start` (dev doesn't cache the same way).
- **Causes:** the page was prerendered at build time and never revalidated; `fetch` was cached by default (Next.js 14) or explicitly; a time-based `revalidate` hasn't elapsed; a CDN caches the HTML; the client router cache holds the old payload.
- **Fix:** decide how fresh it must be, then say so explicitly: tag the data (`cacheTag`/`next: { tags }`) and call `revalidateTag`/`updateTag` when it changes (webhook from the CMS, or the Server Action that changed it); use time-based revalidation for data that can lag; make the route dynamic only if every request truly needs fresh data.

### B2. Data is always fetched fresh when it shouldn't be
- **Symptoms:** slow TTFB, high database or API load, rate-limit errors, a page you expected to be static is dynamic.
- **Detect:** build output shows `ƒ` (dynamic) for the route; look for `cookies()`, `headers()`, `searchParams`, `connection()`, `cache: "no-store"`, `dynamic = "force-dynamic"`, or uncached fetches (Next.js 15+ does not cache `fetch` by default).
- **Causes:** one dynamic API anywhere in the route makes it dynamic; upgrading from 14 to 15 changed the default.
- **Fix:** cache what can be shared (`"use cache"`, `fetch(..., { cache: "force-cache" })` or `next: { revalidate }`, `React.cache` for per-request dedupe); move request-dependent parts into Suspense-wrapped components so the rest stays static.

### B3. One user's data shown to another user
- **Symptoms:** a user sees someone else's name, cart or dashboard. Critical.
- **Detect:** look for personalized data inside cached functions or statically rendered routes; module-level variables holding request data on the server; CDN caching of authenticated HTML or API responses (`Cache-Control: public` or missing `private`); `"use cache"` functions that read cookies through a closure.
- **Causes:** caching keyed without the user; mutable module state shared across requests on a long-lived server; CDN rules caching everything.
- **Fix:** never cache personalized output in a shared cache (use `"use cache: private"` or no caching where your version supports it, keyed by user if cached at all); keep request state in function scope, never module scope; send `Cache-Control: private, no-store` on authenticated responses; purge any affected caches and treat it as a security incident.

### B4. Revalidation called but nothing updates
- **Symptoms:** `revalidatePath`/`revalidateTag` runs without errors but pages still show old data.
- **Detect:** compare the tag or path strings exactly (trailing slashes, dynamic segments: `revalidatePath("/blog/[slug]", "page")` vs a concrete path); check that the data was cached with that tag; check whether revalidation happens in a Route Handler or Server Action (it must run on the server); check multi-instance self-hosting.
- **Causes:** tag mismatch, path vs layout type, revalidating in a different deployment or instance than the one serving traffic (no shared cache handler), the client router cache still holding the page, a CDN in front, a new required argument on `revalidateTag` in Next.js 16 (it takes a cache-life profile; read-your-own-writes uses `updateTag` in Server Actions).
- **Fix:** centralize tag names in constants; revalidate from the action that changes data; call `router.refresh()` or `refresh()` for the current client view where appropriate; configure a shared cache handler when self-hosting several instances; purge or bypass the CDN.

### B5. Back/forward shows old data (client router cache)
- **Symptoms:** after an update, navigating back shows the old list; data refreshes only after a hard reload.
- **Detect:** reproduce with client navigation versus reload; check `staleTimes` in `next.config`.
- **Causes:** the client keeps RSC payloads for prefetched and visited routes for a while; a mutation that doesn't revalidate leaves them stale.
- **Fix:** revalidate in the Server Action that mutates (this also refreshes the client cache); `router.refresh()` after client-side mutations through other APIs; tune `staleTimes` only if you understand the trade-off.

### B6. Time-based revalidation never fires
- **Symptoms:** `export const revalidate = 60` but data stays old for hours, or updates on every request.
- **Detect:** test in a production build (dev always re-renders); check every fetch in the route (the lowest `revalidate` wins for the route); check for errors during background regeneration (the old page keeps serving if regeneration throws).
- **Causes:** misunderstanding stale-while-revalidate (the first request after expiry still gets the old page and triggers regeneration); a failing regeneration; conflicting segment configs.
- **Fix:** check logs for regeneration errors; use on-demand revalidation for content that must update immediately.

### B7. Duplicate requests in one render
- **Symptoms:** the same query runs several times per page view.
- **Detect:** log in the data function; count database queries per request.
- **Causes:** non-`fetch` data access (ORM, SDK) isn't memoized automatically; `generateMetadata` and the page both fetch the same data.
- **Fix:** wrap data functions in `React.cache()` for per-request dedupe.

### B8. Client data cache keys wrong (SWR, TanStack Query)
- **Symptoms:** a list doesn't update after a mutation, the detail page shows another item's data, data from page 1 shows on page 2.
- **Detect:** inspect query keys; check `mutate`/`invalidateQueries` calls; check that keys include every variable the fetch depends on.
- **Causes:** keys missing parameters, invalidation using a different key shape, server-provided initial data never reconciled.
- **Fix:** build keys from all inputs (`["invoices", { page, filter }]`), invalidate by prefix after mutations, hydrate server data with the library's official SSR pattern.

---

## Fetching and races

### B9. Request waterfalls
- **Symptoms:** a page takes the sum of all its requests; the Network or server trace shows requests in a staircase.
- **Detect:** sequential `await`s of independent data in a Server Component; nested components each awaiting before rendering children that also fetch; client components fetching in effects after parents finish.
- **Causes:** writing awaits one after another out of habit.
- **Fix:** start independent requests together (`Promise.all`, or create promises first and await later), move awaits down into Suspense boundaries, fetch on the server rather than in client effects, preload data a child will need.

### B10. Out-of-order responses (search-as-you-type, fast filter changes)
- **Symptoms:** results don't match the current query; a slow earlier request overwrites a newer one.
- **Detect:** throttle the network and type quickly; watch response order in the Network panel.
- **Causes:** each request sets state when it resolves, regardless of whether it's still relevant.
- **Fix:** cancel with `AbortController` in the effect cleanup, or ignore stale results with a flag; use a data library that handles this; debounce input; prefer `useTransition`/`useDeferredValue` for client-side filtering.

### B11. Fetching in `useEffect` without cleanup
- **Symptoms:** double requests in development, "can't update state on an unmounted component"-style issues, flashes of empty state, memory growth.
- **Detect:** effects that fetch and `setState` with no abort or ignore flag.
- **Causes:** Strict Mode mounts components twice in development to expose missing cleanup; fast navigation unmounts components mid-request.
- **Fix:** abort or ignore in the cleanup; better, fetch on the server or with a data library.

### B12. Relative URLs and self-calls from the server
- **Symptoms:** "Failed to parse URL from /api/…", `ECONNREFUSED` during build, works in the browser only.
- **Detect:** `fetch("/api/...")` or `fetch(process.env.NEXT_PUBLIC_SITE_URL + "/api")` inside a Server Component, `generateStaticParams` or `generateMetadata`.
- **Causes:** the server has no base URL; during `next build` your own API isn't running.
- **Fix:** call the data function directly from the Server Component instead of going through your own Route Handler; use absolute URLs only for external APIs.

### B13. Unhandled fetch failures
- **Symptoms:** a blank section, `undefined` errors deep in rendering, JSON parse errors ("Unexpected token <") when an HTML error page comes back.
- **Detect:** fetches without `res.ok` checks; `await res.json()` on error responses; no timeout.
- **Causes:** assuming success; proxies or captive portals returning HTML.
- **Fix:** check `res.ok` and content type, validate response shape (Zod or similar), set timeouts with `AbortSignal.timeout`, render an error state.

### B14. Pagination and infinite scroll duplicates or gaps
- **Symptoms:** repeated or missing items when loading more, especially while new items are being created.
- **Detect:** offset-based pagination over a changing list; unstable sort order (sorting by a non-unique field).
- **Causes:** offsets shift when rows are added or removed; ties in sort order return rows in arbitrary order.
- **Fix:** cursor-based pagination with a unique tie-breaker (`createdAt, id`); dedupe by ID on the client; keep page/cursor in the URL.

---

## Server Actions and mutations

### B15. "Failed to find Server Action"
- **Symptoms:** that error after a deploy; forms stop working for users with an open tab; errors when running several instances.
- **Detect:** check whether it starts right after deploys; check self-hosted instances share the same build.
- **Causes:** action IDs change between builds; an old client calls an action that no longer exists (version skew); instances with different builds or encryption keys.
- **Fix:** enable skew protection on your platform (Vercel Skew Protection), or set a stable `deploymentId`; when self-hosting, deploy the same build everywhere and set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` at build time; prompt a reload on mismatch.

### B16. Server Action input not validated or authorized
- See F1 and F3. Every action is a public POST endpoint.

### B17. Mutation succeeds but the UI doesn't change
- **Symptoms:** the database updated, but the list on screen didn't.
- **Detect:** check that the action calls `revalidatePath`/`revalidateTag`/`updateTag` or `refresh()`, or returns new state used by `useActionState`.
- **Causes:** no revalidation; revalidating the wrong path; client state copied from props once (see C5).
- **Fix:** revalidate what changed in the action; derive client state from props or reset it with a `key`.

### B18. Double submits and duplicate records
- **Symptoms:** two orders, two comments, two emails.
- **Detect:** click submit twice fast; press Enter twice; retry on a slow network.
- **Causes:** no pending state, retries without idempotency, optimistic updates without dedupe.
- **Fix:** disable the button while pending (`useFormStatus`, `useActionState`), send an idempotency key, enforce uniqueness on the server.

### B19. Server Action payload too large or non-serializable
- **Symptoms:** "Body exceeded 1 MB limit", errors passing `File`, `Date` or class instances, actions failing only with big uploads.
- **Detect:** check `serverActions.bodySizeLimit`; check argument types.
- **Causes:** the default body limit; non-serializable arguments.
- **Fix:** upload large files directly to storage with a signed URL; raise the limit deliberately; pass plain values or `FormData`.

---

## Routing and navigation

### B20. Async `params` and `searchParams`
- **Symptoms:** warnings or errors about accessing `params.id` synchronously; `undefined` params after upgrading to Next.js 15+; type errors on `PageProps`.
- **Detect:** pages, layouts, `generateMetadata` and Route Handlers reading `params.x` without `await`; `cookies()`/`headers()` used without `await`.
- **Causes:** these APIs became promises in Next.js 15.
- **Fix:** `const { id } = await params`; in Client Components, `use(params)` or `useParams()`. Run the `next-async-request-api` codemod for bulk changes.

### B21. 404 for valid dynamic routes, or build too slow
- **Symptoms:** pages missing in production that work in dev; build generating thousands of pages.
- **Detect:** check `generateStaticParams`, `dynamicParams`, and the casing and encoding of slugs (spaces, Unicode, trailing slashes).
- **Causes:** `dynamicParams = false` with an incomplete list; slugs encoded differently than stored; prerendering everything at build.
- **Fix:** allow on-demand rendering for the long tail (prerender the top pages only); normalize slugs; decode params before lookup.

### B22. Wrong router API
- **Symptoms:** "NextRouter was not mounted", `router.query` undefined, `useRouter` from the wrong package.
- **Detect:** `import { useRouter } from "next/router"` inside `app/`.
- **Causes:** mixing Pages Router and App Router APIs.
- **Fix:** in `app/`, use `next/navigation` (`useRouter`, `usePathname`, `useSearchParams`, `useParams`); `redirect()` on the server.

### B23. Navigation done with buttons or `window.location`
- **Symptoms:** full page reloads, lost state, no prefetching, no open-in-new-tab, broken Back behavior.
- **Detect:** `onClick={() => router.push(...)}` on non-links; `window.location.href =` for internal routes.
- **Causes:** treating navigation as an action.
- **Fix:** `<Link href>` for navigation; `router.push` only after an action completes.

### B24. Proxy (middleware) bugs
- **Symptoms:** redirect loops, static assets or images blocked, slow every request, auth applied to some routes but not others, "middleware is deprecated" warnings on Next.js 16.
- **Detect:** read the `matcher`; check whether `_next/static`, `_next/image`, `favicon.ico` and public files are excluded; trace redirect chains in the Network panel.
- **Causes:** missing or overly broad matchers; redirecting to a path the proxy also redirects; heavy work (database calls) in the proxy; Next.js 16 renamed `middleware.ts` to `proxy.ts` (Node runtime only).
- **Fix:** precise matchers that exclude assets; guard against redirecting to the current path; keep the proxy to cheap checks (cookie presence, rewrites); do real authorization in the data layer (see F2); run the `middleware-to-proxy` codemod when upgrading.

### B25. Redirect loops and URL mismatches
- **Symptoms:** "Too many redirects", trailing-slash ping-pong, locale prefix loops.
- **Detect:** `curl -I -L` the URL; check `trailingSlash`, `basePath`, i18n config, CDN and hosting redirects, and proxy logic together.
- **Causes:** two layers disagreeing about the canonical URL.
- **Fix:** pick one canonical form and enforce it in one layer.

### B26. Parallel and intercepting route failures
- **Symptoms:** 404 or build error on refresh or deep links in a route with `@slot` folders ("Missing required default.js for parallel route"); modals that show as full pages, or full pages that show as modals.
- **Detect:** check every slot has `default.tsx`; test soft navigation versus hard refresh.
- **Causes:** on hard navigation Next.js can't infer a slot's state without a default; interception applies only on client navigation.
- **Fix:** add `default.tsx` (often returning `null`); design both the intercepted (modal) and direct (page) views.

### B27. State persists or resets unexpectedly across navigation
- **Symptoms:** a form keeps old values when moving from `/users/1` to `/users/2`; a sidebar loses scroll on every page; an animation doesn't replay.
- **Detect:** check whether the component lives in a layout (persists), a template (remounts), or a page that React reuses for the same route with different params.
- **Causes:** React keeps component state when the component type and position are the same.
- **Fix:** put a `key` on the component tied to the param (`key={userId}`) to reset it; move persistent UI into layouts; use `template.tsx` for per-navigation remounts.

### B28. Scroll and hash problems
- **Symptoms:** a new page opens scrolled to the middle; anchor links land under the sticky header; Back doesn't restore scroll.
- **Detect:** test client navigation between long pages; check for `scroll={false}` on links, scroll containers other than the window, and missing `scroll-margin-top`.
- **Causes:** custom scroll containers break the router's scroll handling; sticky headers cover anchors.
- **Fix:** let the window scroll where possible; set `scroll-margin-top` on targets; restore custom container scroll manually.
