# A. Rendering, hydration and component boundaries

Bugs in how a page renders on the server, hydrates in the browser, and splits between Server and Client Components. Each entry lists symptoms, how to detect it, common causes and the fix. Error titles are paraphrased; match on the meaning, and read the linked Next.js error page for your version.

## Contents

- A1–A7 Hydration mismatches
- A8–A14 Server and Client Component boundaries
- A15–A17 Suspense, streaming and prerendering
- A18–A21 Errors, boundaries and blank screens
- A22–A27 React rendering mistakes

---

## Hydration mismatches

Hydration is React attaching to server HTML. If the first client render differs from the server HTML, React warns, may throw away the server HTML and re-render on the client (slow, flashes), and in the worst case leaves the page broken. React 19 prints a diff of the mismatching markup; read it first.

### A1. Invalid HTML nesting
- **Symptoms:** "In HTML, `<div>` cannot be a descendant of `<p>`" or a hydration error pointing at markup that looks identical; content duplicated or moved after load.
- **Detect:** the React diff names the elements; search the component for `<p>` wrapping components that render `<div>`, `<ul>`, `<h*>`; `<a>` inside `<a>` (a `<Link>` inside a clickable card that is also a link); `<button>` inside `<button>` or `<a>`; `<form>` inside `<form>`; table elements outside `<table>`/`<tbody>`.
- **Causes:** the browser's HTML parser silently repairs invalid nesting in server HTML, so the DOM no longer matches what React expects. Often hidden inside a component (a `Text` component that renders `<p>` around rich content).
- **Fix:** make the markup valid (`<div>` instead of `<p>`, one link per card with other actions as siblings, stretched-link pattern). Validate with the W3C validator or an HTML lint rule.

### A2. Browser-only values read during render
- **Symptoms:** hydration error on a component that reads `window`, `localStorage`, `navigator`, `matchMedia`, `document.cookie` or screen size; content flips right after load.
- **Detect:** grep for `typeof window`, `window.`, `localStorage`, `navigator.`, `matchMedia`, `innerWidth` inside render bodies (not inside effects or handlers).
- **Causes:** the server has no browser, so it renders one branch; the client renders another.
- **Fix:** render the same thing on both sides first, then update on the client: read the value in `useEffect` (accepting a placeholder), use `useSyncExternalStore` with a `getServerSnapshot`, defer the subtree into a client-only component with a stable placeholder and a `<Suspense>`/`next/dynamic` (`ssr: false` only from a Client Component), or move the value to the server (a cookie for theme or layout preference). Recent React versions add dedicated APIs for client-only content; check the Next.js "preventing flash before hydration" guide for your version.

### A3. Time, randomness and locale in render
- **Symptoms:** mismatch on dates ("5 minutes ago"), times, random IDs, shuffled lists, formatted numbers; often only for users in other time zones or locales.
- **Detect:** grep render code for `new Date()`, `Date.now()`, `Math.random()`, `toLocaleString`, `toLocaleDateString`, `Intl.*Format` without explicit locale/time zone, `crypto.randomUUID()`.
- **Causes:** the server runs in UTC (and often `en-US`), the browser in the user's zone and locale; time passes between server render and hydration; random values differ per render.
- **Fix:** format with an explicit `locale` and `timeZone`; pass a timestamp computed once on the server as a prop; render relative times on the client after mount (or with `suppressHydrationWarning` on that one text node, which is the documented exception for timestamps); use `useId()` for IDs; shuffle on the server once and pass the result.

### A4. HTML changed by something outside React
- **Symptoms:** hydration errors only for some users or browsers; extra attributes (`data-gr-*`, `cz-shortcut-listen`) in the diff; errors that vanish in a private window.
- **Detect:** reproduce with extensions disabled; compare the raw HTML response (`curl`) with the DOM; check CDN features that rewrite HTML (minification, email obfuscation, Rocket Loader-style script rewriting, A/B testing snippets).
- **Causes:** browser extensions (password managers, grammar tools, translators, dark-mode extensions), CDN HTML rewriting, third-party scripts that edit the DOM before hydration, browser auto-translate.
- **Fix:** disable HTML rewriting at the CDN; load DOM-editing third-party scripts after hydration; for unavoidable extension attributes on `<html>`/`<body>`, `suppressHydrationWarning` on those elements only. Don't chase extension-only errors as app bugs beyond that.

### A5. Theme, auth or preference flash and mismatch
- **Symptoms:** dark-mode users see a white flash; a "Sign in" button flips to the avatar; the theme toggle shows the wrong icon; hydration warnings on `<html class>`.
- **Detect:** throttle the network and reload; check where the theme or session is read (localStorage in render?).
- **Causes:** the server doesn't know the client's preference, so it renders a default.
- **Fix:** store preferences in a cookie and render the right value on the server; or set the class with a tiny inline script before hydration (`next-themes`) plus `suppressHydrationWarning` on `<html>`; render auth-dependent UI on the server from the session, or show a neutral skeleton until it's known. Theme-dependent icons render a placeholder until mounted.

### A6. CSS-in-JS or style injection misconfigured
- **Symptoms:** unstyled flash, `className` mismatch warnings (`sc-abc` vs `sc-xyz`), styles in the wrong order between dev and production.
- **Detect:** check for styled-components/Emotion/MUI without the App Router registry setup; check whether the library supports Server Components.
- **Causes:** styles generated during server render aren't collected into the HTML, or class names are generated differently on each side.
- **Fix:** follow the library's official Next.js App Router setup (style registry with `useServerInsertedHTML`, the compiler option in `next.config`), or move to a zero-runtime approach (CSS Modules, Tailwind, vanilla-extract).

### A7. Non-deterministic IDs and keys
- **Symptoms:** `id`/`aria-*`/`htmlFor` mismatch warnings; labels not linked to inputs after hydration.
- **Detect:** grep for IDs built from counters, `Math.random()` or `Date.now()`.
- **Causes:** module-level counters and random IDs produce different values on server and client (and across requests).
- **Fix:** `useId()` for element IDs; stable data IDs for list keys.

---

## Server and Client Component boundaries

### A8. Hooks or browser APIs in a Server Component
- **Symptoms:** "useState/useEffect/useContext only works in Client Components", "Event handlers cannot be passed to Client Component props", "createContext only works in Client Components", class components failing.
- **Detect:** the error names the file; check for missing `"use client"`.
- **Causes:** components in `app/` are Server Components unless the file (or a file importing it) is marked `"use client"`; third-party components without the directive.
- **Fix:** add `"use client"` to the smallest interactive component, not the page. For third-party components that lack it, re-export them from a small file that starts with `"use client"`.

### A9. Server-only code imported into a Client Component
- **Symptoms:** "You're importing a component that needs `next/headers`/`server-only`", "Module not found: Can't resolve 'fs'/'net'/'tls'", a database client in the browser bundle, secrets showing up in client JavaScript.
- **Detect:** follow the import chain from the `"use client"` file; anything it imports becomes client code. Search client bundles for server package names.
- **Causes:** a shared `utils` or `lib` file mixes server and client code; a Client Component imports a module that imports the database.
- **Fix:** split modules by side; mark server modules with `import "server-only"` so mistakes fail the build; pass server data as props or call a Server Action.

### A10. Non-serializable props across the boundary
- **Symptoms:** "Functions cannot be passed directly to Client Components unless you explicitly expose it with 'use server'", "Only plain objects can be passed to Client Components", class instances losing methods, Decimal/BigInt/ObjectId errors.
- **Detect:** look at the props of every Client Component rendered from a Server Component.
- **Causes:** passing callbacks, class instances (ORM models, `Decimal`, MongoDB `ObjectId`), symbols, or objects with prototypes.
- **Fix:** pass plain data (map records to DTOs, convert IDs and decimals to strings/numbers), pass Server Actions for callbacks, or move the handler into the Client Component.

### A11. Async Client Components and misuse of `use`
- **Symptoms:** "async/await is not yet supported in Client Components", infinite suspense, a promise re-created every render.
- **Detect:** `"use client"` files with `export default async function`; `use(fetch(...))` created during render.
- **Causes:** only Server Components can be async; promises created during a client render are new each time, so `use()` never settles.
- **Fix:** fetch in a Server Component and pass data or a promise (created on the server) as a prop and read it with `use()`; or use a client data library (SWR, TanStack Query).

### A12. Context providers at the wrong level
- **Symptoms:** "useX must be used within XProvider", context undefined in some routes, the whole app forced into client rendering.
- **Detect:** find where providers are rendered; check route groups with separate layouts; check portals rendered outside the provider.
- **Causes:** provider placed in one layout but consumer in another branch; provider in a Server Component file without `"use client"`; reading context in a Server Component (not possible).
- **Fix:** a single `"use client"` `Providers` component rendered in the layout that covers every consumer, wrapping `children`. Pass server data into it as props.

### A13. `"use client"` too high in the tree
- **Symptoms:** large client bundles, slow hydration, server-only data fetching impossible below the boundary, secrets accidentally pulled into the client.
- **Detect:** `"use client"` at the top of `page.tsx` or `layout.tsx`; count client components; bundle analyzer.
- **Causes:** adding the directive to silence a hook error.
- **Fix:** move interactivity into small leaf components; pass Server Components as `children` to client wrappers.

### A14. `next/dynamic` with `ssr: false` in a Server Component
- **Symptoms:** "`ssr: false` is not allowed with `next/dynamic` in Server Components".
- **Detect:** the error names the file.
- **Causes:** client-only loading must be decided in a Client Component.
- **Fix:** create a small Client Component that calls `next/dynamic(..., { ssr: false })` and render that from the Server Component.

---

## Suspense, streaming and prerendering

### A15. `useSearchParams` without a Suspense boundary
- **Symptoms:** build error "useSearchParams() should be wrapped in a suspense boundary" (missing-suspense-with-csr-bailout), or a page that is blank until JavaScript loads.
- **Detect:** every component calling `useSearchParams()` needs a `<Suspense>` above it on statically rendered routes.
- **Causes:** search params aren't known at build time, so the nearest Suspense boundary (or the whole page) falls back to client rendering.
- **Fix:** wrap the smallest subtree that reads search params in `<Suspense fallback={…}>`, or read `searchParams` in the page (Server Component) and pass values down; or make the route dynamic deliberately.

### A16. Request data or uncached data outside Suspense (Cache Components)
- **Symptoms:** with `cacheComponents` enabled: "Uncached data was accessed outside of `<Suspense>`" (blocking-route), "Cannot access `Date.now()`/`Math.random()`/`crypto` before other uncached data", sync `params`/`headers` errors during prerender.
- **Detect:** the dev overlay points at the component; in CI run `next build --debug-prerender` for readable stacks.
- **Causes:** Next.js 16's prerendering needs to know which parts are static. Awaiting `params`, `cookies()`, `headers()`, `connection()` or an uncached fetch without a Suspense boundary blocks the static shell.
- **Fix:** wrap the dynamic part in `<Suspense>`; cache data that can be shared with `"use cache"` plus `cacheLife`/`cacheTag`; move time and randomness into Client Components, a cached function, or after `connection()`; use `performance.now()` for timing.

### A17. Streaming and `loading.tsx` not showing
- **Symptoms:** the page waits for all data before showing anything; skeletons never appear; streaming works locally but not in production.
- **Detect:** check that `loading.tsx` or `<Suspense>` sits above the slow `await`; check the response is chunked (DevTools timing, `curl -N`); check for a reverse proxy buffering responses.
- **Causes:** the slow await is in the layout (above the boundary), data is awaited at the top of the page instead of inside the suspended child, `Promise.all` waits for the slowest request, a proxy (nginx `proxy_buffering on`, some CDNs) or compression buffers the stream.
- **Fix:** move slow awaits into components inside `<Suspense>`; split independent data into separate boundaries; disable proxy buffering for Next.js responses (`X-Accel-Buffering: no` or the proxy setting).

---

## Errors, boundaries and blank screens

### A18. "Application error: a client-side exception has occurred"
- **Symptoms:** a white page with that message in production; works in dev.
- **Detect:** open the browser console for the real error; reproduce with `next build && next start`; enable source maps for the investigation.
- **Causes:** an uncaught client-side error with no error boundary (often undefined data, a missing env var on the client, a browser API missing in one browser, a chunk load failure after deploy).
- **Fix:** fix the underlying error (see the catalogue entry for its class) and add `error.tsx` boundaries so one failing segment doesn't blank the app.

### A19. Error boundary doesn't catch the error
- **Symptoms:** `error.tsx` exists but the app still crashes or shows the default error page.
- **Detect:** where is the error thrown? Same-segment `layout.tsx`, the root layout, an event handler, an async callback, a `setTimeout`?
- **Causes:** an `error.tsx` doesn't catch errors in the `layout.tsx` of its own segment (the parent boundary does); root layout errors need `global-error.tsx`, which must render `<html>` and `<body>`; React error boundaries don't catch errors in event handlers, async code or effects' async callbacks; `error.tsx` must be a Client Component.
- **Fix:** put the boundary one level up, add `global-error.tsx`, catch handler and async errors explicitly (show a toast or set error state), and report them to monitoring.

### A20. `redirect()` or `notFound()` swallowed by try/catch
- **Symptoms:** redirects don't happen; logs show `NEXT_REDIRECT` or `NEXT_NOT_FOUND` errors; a Server Action "fails" after succeeding.
- **Detect:** look for `redirect()`, `permanentRedirect()`, `notFound()`, `forbidden()`, `unauthorized()` inside `try` blocks.
- **Causes:** these functions work by throwing a special error that Next.js catches; a broad `catch` intercepts it.
- **Fix:** call them after the `try/catch`, or rethrow with `unstable_rethrow(err)` (check your version) at the top of the catch.

### A21. Error details hidden or leaked
- **Symptoms:** production shows "An error occurred in the Server Components render" with a digest and no message; or the reverse, raw database errors shown to users.
- **Detect:** match the `digest` on the client with server logs.
- **Causes:** Next.js strips server error messages in production to avoid leaking secrets; some code renders `error.message` from untrusted sources.
- **Fix:** look up the digest in server logs; return expected errors (validation, not-found) as values rather than throwing; show friendly messages and log details server-side.

---

## React rendering mistakes

### A22. Rendering `0`, `NaN` or `""` by accident
- **Symptoms:** a stray `0` appears in the UI.
- **Detect:** grep for `{count && …}`, `{items.length && …}`.
- **Causes:** `&&` returns the left value when it's falsy, and React renders `0` and `NaN`.
- **Fix:** `{count > 0 ? … : null}` or `{Boolean(x) && …}`.

### A23. "Objects are not valid as a React child"
- **Symptoms:** that error, often with a Date or an API object.
- **Detect:** the component stack points at the JSX expression.
- **Causes:** rendering a Date, an object or a promise directly.
- **Fix:** format the value (`Intl.DateTimeFormat`), render a field, or await/`use()` the promise.

### A24. Wrong or unstable list keys
- **Symptoms:** typing in one row's input moves to another row, checkboxes stay checked on the wrong item after delete or sort, animations glitch, "Each child should have a unique key" or duplicate key warnings.
- **Detect:** grep for `key={index}`, `key={i}`, keys from non-unique fields, missing keys.
- **Causes:** index keys tie state to position, not identity.
- **Fix:** use stable, unique IDs from the data; generate IDs when items are created, not during render.

### A25. Component defined inside another component
- **Symptoms:** inputs lose focus on every keystroke, child state resets, effects re-run constantly.
- **Detect:** `function Row()` or `const Row = () =>` declared inside a component body and used as `<Row />`.
- **Causes:** a new component type every render means React unmounts and remounts it.
- **Fix:** move the component to module scope and pass props.

### A26. Portals and `document` during server render
- **Symptoms:** "document is not defined" from a modal or tooltip library.
- **Detect:** `createPortal(…, document.body)` evaluated during render.
- **Causes:** the server has no `document`.
- **Fix:** mount the portal after hydration (render nothing until mounted) or use a library that handles SSR (Radix, Base UI, React Aria).

### A27. State changes during render
- **Symptoms:** "Too many re-renders", "Cannot update a component while rendering a different component", "Maximum update depth exceeded".
- **Detect:** `setState` called directly in the render body or in a child's render via a parent callback; `onClick={handler()}` instead of `onClick={handler}`.
- **Causes:** updating state while rendering triggers another render, forever.
- **Fix:** move updates into event handlers or effects; derive values during render instead of storing them (see C1 and C5).
