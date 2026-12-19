# G. Build, configuration, runtime and deploy

Bugs that appear only in `next build`, only after deploying, only on one host, or only after an upgrade. Start by asking: does it reproduce with `next build && next start` locally? If yes, it's a build or production-mode bug; if no, it's an environment or platform bug.

## Contents

- G1–G4 Environment variables
- G5–G9 Build errors
- G10–G13 Modules and runtimes
- G14–G19 Deploy, self-hosting and version skew
- G20–G23 Upgrades and dev tooling

---

## Environment variables

### G1. `NEXT_PUBLIC_` values frozen at build time
- **Symptoms:** the staging API URL shows up in production; changing an env var on the server does nothing for client code; Docker images built once can't be configured per environment.
- **Detect:** `NEXT_PUBLIC_` values read in client code; images built in CI with one set of values and deployed to many environments.
- **Causes:** `NEXT_PUBLIC_` variables are inlined into the JavaScript at build time.
- **Fix:** build per environment, or read runtime config on the server and pass it to the client (props, a small config endpoint, or a script tag rendered by a Server Component).

### G2. Variables undefined on the server or in one environment
- **Symptoms:** `undefined` in production but fine locally; a build fails because a variable is missing.
- **Detect:** check which `.env*` files load in which mode (`.env.local` isn't loaded in test; `.env.production` only in production builds); check the hosting dashboard; check typos and case.
- **Causes:** load-order assumptions; variables defined only on a developer machine; dynamic access like `process.env[name]` (not inlined for client code).
- **Fix:** validate env vars at startup with a schema (for example with `@t3-oss/env-nextjs` or Zod) so the failure is clear; access client vars by literal name.

### G3. Secrets with `NEXT_PUBLIC_`
- See F6.

### G4. Different behavior per environment
- **Symptoms:** a preview deployment works and production doesn't, or the reverse.
- **Detect:** compare env vars, domains (cookies and CORS), feature flags, region and runtime settings between the two.
- **Causes:** configuration drift.
- **Fix:** keep environment differences in one documented place; make production values explicit.

---

## Build errors

### G5. Prerender errors during `next build`
- **Symptoms:** "Error occurred prerendering page /x"; the build fails on a page that works in dev.
- **Detect:** run `next build --debug-prerender` to get readable stacks; check what the page does at build time (fetching APIs not available in CI, reading request APIs, using browser globals).
- **Causes:** static generation runs the page at build time without a request; external services or databases unreachable from the build machine; code that assumes `window`.
- **Fix:** make the page dynamic or wrap request-dependent parts in Suspense; make the data available at build time or defer it; guard browser code (see A2).

### G6. Errors about dynamic usage during build
- **Symptoms:** "Dynamic server usage", "Route … couldn't be rendered statically because it used `cookies`", "used `Date.now()` before accessing uncached data" (Cache Components), "Uncached data was accessed outside of `<Suspense>`".
- **Detect:** read the linked error page under the Next.js docs' errors index; find the call.
- **Causes:** using request-time APIs in a route meant to be static; with Cache Components, uncached work not wrapped in Suspense or `"use cache"`.
- **Fix:** move the dynamic part under a Suspense boundary, cache it, or mark the route dynamic on purpose; call `await connection()` before reading the current time when it must be per-request.

### G7. Type errors only in the build
- **Symptoms:** dev runs, `next build` fails on type errors.
- **Detect:** run `tsc --noEmit` in CI; check generated route types (`PageProps`, typed routes).
- **Causes:** dev doesn't type-check everything; Next.js 15+ changed page prop types (async params).
- **Fix:** run type checks in CI and fix them; don't set `ignoreBuildErrors`. Note that Next.js 16 removed `next lint`, so run ESLint (or Biome) directly.

### G8. Case-sensitive imports
- **Symptoms:** "Module not found" on Linux CI or the server, but fine on macOS or Windows.
- **Detect:** compare import paths with actual file names, letter by letter.
- **Causes:** case-insensitive local file systems.
- **Fix:** match the case; rename files with `git mv` in two steps if only the case changes.

### G9. Build too slow, out of memory, or timing out
- **Symptoms:** "JavaScript heap out of memory"; the hosting build times out; page data size warnings.
- **Detect:** number of statically generated pages; size of data per page; heavy imports in `generateStaticParams`.
- **Causes:** prerendering too many pages; large page data; huge dependency graphs.
- **Fix:** prerender the important pages and render the rest on demand; reduce data per page; increase memory as a short-term step only.

---

## Modules and runtimes

### G10. ESM/CommonJS and package compatibility
- **Symptoms:** "require() of ES Module", "Cannot use import statement outside a module", "Module not found: Can't resolve 'fs'", packages that work in Node but not in the bundle.
- **Detect:** the failing package's `type`, `exports` and `main` fields; whether it's imported from client code.
- **Causes:** packages that need Node APIs used in client code; untranspiled packages in a monorepo; packages that must not be bundled.
- **Fix:** keep Node-only packages on the server; `transpilePackages` for workspace packages that ship TypeScript or modern syntax; `serverExternalPackages` for native or heavy server packages that shouldn't be bundled.

### G11. "Invalid hook call" or duplicate React
- **Symptoms:** "Invalid hook call. Hooks can only be called inside the body of a function component", context values missing across packages.
- **Detect:** `npm ls react react-dom`; check that a linked or workspace package isn't bringing its own React.
- **Causes:** two copies of React, mismatched React and React DOM versions, or hooks called conditionally or outside components.
- **Fix:** one React version; React as a peer dependency in shared packages; follow the rules of hooks.

### G12. Edge runtime limits
- **Symptoms:** "The edge runtime does not support Node.js 'crypto' module", database drivers failing, size limit errors.
- **Detect:** `export const runtime = "edge"` on routes; packages that need Node APIs or TCP.
- **Causes:** the edge runtime is a restricted web-standard environment.
- **Fix:** use the Node runtime unless you need edge for a measured reason; use edge-compatible clients (HTTP-based database drivers, Web Crypto).

### G13. Proxy (middleware) runtime constraints
- **Symptoms:** slow or failing proxy; certain APIs unavailable; different behavior after upgrading to Next.js 16.
- **Detect:** what the proxy imports; which runtime your version uses for it (Next.js 16's `proxy.ts` runs on Node; older `middleware.ts` defaulted to edge).
- **Causes:** heavy imports or database calls in the proxy.
- **Fix:** keep the proxy small; move work into routes and the data layer.

---

## Deploy, self-hosting and version skew

### G14. ChunkLoadError and version skew after deploy
- **Symptoms:** "ChunkLoadError: Loading chunk … failed", "Failed to find Server Action", blank pages for users who had the old version open, errors that spike right after a deploy then fade.
- **Detect:** error timing versus deploy time; old asset URLs returning 404.
- **Causes:** the browser runs the old build and requests files or action IDs that the new build no longer has.
- **Fix:** platform skew protection (or a stable `deploymentId`); keep previous build assets available for a while; reload on chunk load failure (once, to avoid loops); set `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` consistently.

### G15. Self-hosting with several instances
- **Symptoms:** revalidation works on one server only; users see different versions depending on which server answers; ISR pages flip between old and new.
- **Detect:** count instances; check where the cache is stored.
- **Causes:** the default cache is per instance on local disk and memory.
- **Fix:** configure a shared cache handler (for example Redis-backed); deploy the same build to all instances; set the same encryption key and `deploymentId`.

### G16. Standalone output missing files
- **Symptoms:** 404 for images, CSS or `public` files in a Docker container using `output: "standalone"`; missing `sharp` warnings.
- **Detect:** inspect the image; check that `public` and `.next/static` were copied next to the standalone server.
- **Causes:** standalone output doesn't include `public` or `.next/static` by default.
- **Fix:** copy both folders in the Dockerfile (as in the official example); install `sharp` for production image optimization where your version needs it.

### G17. Reverse proxy and CDN problems
- **Symptoms:** streaming doesn't stream (the page arrives all at once); wrong host or protocol in redirects and absolute URLs; cookies lost; WebSocket and HMR failing behind a proxy in dev.
- **Detect:** test the origin directly versus through the proxy; check `X-Forwarded-*` headers; check proxy buffering and compression settings.
- **Causes:** nginx and similar proxies buffer responses by default; forwarded headers not passed.
- **Fix:** disable buffering for Next.js responses (`X-Accel-Buffering: no` or proxy config); forward host and protocol headers; configure the CDN to respect `Cache-Control`.

### G18. Static export limits
- **Symptoms:** build errors with `output: "export"` about features that need a server (rewrites, headers, Server Actions, dynamic routes without `generateStaticParams`, the image optimizer, cookies).
- **Detect:** read the error; list server-only features used.
- **Causes:** a static export has no server at runtime.
- **Fix:** drop server features, use a custom image loader, or don't use static export.

### G19. `basePath`, `assetPrefix` and subpath hosting
- **Symptoms:** assets 404 when hosted under `/app`; links missing the prefix; images broken.
- **Detect:** hard-coded absolute paths (`/images/x.png`) in CSS or `<img>`; links built by string.
- **Causes:** paths that bypass Next.js helpers.
- **Fix:** set `basePath` once; use `Link`, `next/image` and imported assets; prefix manual URLs.

---

## Upgrades and dev tooling

### G20. Breakages after upgrading Next.js or React
- **Symptoms:** a wave of warnings and errors after an upgrade: async request APIs (15), `fetch` no longer cached by default (15), `middleware` renamed to `proxy` (16), `revalidateTag` signature change (16), `next/image` defaults and `priority` changes (16), `next lint` removed (16), Turbopack as the default bundler (16), React 19 changes (`ref` as a prop, removed legacy APIs, form auto-reset).
- **Detect:** read the official upgrade guide for each version you crossed; run the official codemods (`npx @next/codemod@latest`).
- **Causes:** behavior changes between major versions.
- **Fix:** upgrade one major version at a time; run codemods; read the bundled docs in `node_modules/next/dist/docs/` for the installed version.

### G21. Custom webpack config ignored or failing with Turbopack
- **Symptoms:** a loader or plugin no longer runs; build differs between dev and production.
- **Detect:** `webpack()` in `next.config`; which bundler each command uses in your version.
- **Causes:** Turbopack doesn't run webpack config.
- **Fix:** use Turbopack's supported options (`turbopack.rules`, resolve aliases), or opt back into webpack deliberately until migrated.

### G22. Fast Refresh doing full reloads or losing state
- **Symptoms:** every edit reloads the page; state resets on save.
- **Detect:** the console warning naming the file; files that export both components and non-components; anonymous default exports; class components.
- **Causes:** Fast Refresh can only preserve state for modules that export only React components.
- **Fix:** move non-component exports to separate files; name components.

### G23. Monorepo issues
- **Symptoms:** changes in a shared package not picked up; duplicate React; TypeScript paths resolving in the editor but not the build; Tailwind not seeing classes in packages.
- **Detect:** check `transpilePackages`, workspace dependency versions, `tsconfig` paths, Tailwind sources.
- **Causes:** the app treats workspace packages as external code.
- **Fix:** list workspace packages in `transpilePackages`, align versions, add package folders to Tailwind sources, set the output file tracing root when deploying standalone.
