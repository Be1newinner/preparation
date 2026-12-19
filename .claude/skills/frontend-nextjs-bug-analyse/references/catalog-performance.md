# E. Performance and Core Web Vitals

Slowness is a bug when users feel it. Measure before changing anything, in a production build, on a throttled mid-range phone profile. Field data (real users) beats lab data when they disagree.

Targets at the 75th percentile: **LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.** TTFB under about 0.8 s helps LCP.

## Contents

- E1–E3 The three vitals
- E4–E8 JavaScript and bundle size
- E9–E12 Data and server time
- E13–E17 Rendering, memory and third parties

---

## The three vitals

### E1. Slow LCP (Largest Contentful Paint)
- **Symptoms:** the main image or heading appears late; Lighthouse or field data shows LCP above 2.5 s.
- **Detect:** the Performance panel's LCP marker and its breakdown (TTFB, resource load delay, resource load time, render delay); find the LCP element.
- **Causes, by phase:** slow server response (uncached dynamic rendering, slow data, cold starts); the LCP image discovered late (CSS background, client-rendered, lazy-loaded, behind JavaScript); a huge image; render blocked by fonts, CSS or client JavaScript; the LCP element rendered only after hydration.
- **Fix:** cache or stream the page so HTML arrives fast; render the LCP element on the server; use `next/image` with high priority (`priority`, `preload` in Next.js 16) and correct `sizes`; never lazy-load the hero; preconnect to the image host if it is external; trim render-blocking CSS and fonts.

### E2. Layout shift (CLS)
- **Symptoms:** content jumps while loading; users click the wrong thing.
- **Detect:** Performance panel layout-shift entries, or the Layout Shift regions overlay in the Rendering drawer; the web-vitals library attribution build names the shifting elements.
- **Causes:** images and embeds without dimensions; ads, banners and cookie notices inserted above content; web fonts swapping with different metrics; content loaded client-side pushing things down; skeletons that differ in size from real content; animating layout properties.
- **Fix:** reserve space (width/height, `aspect-ratio`, min-heights); insert late content below the fold or in reserved slots; `next/font` with size-adjusted fallbacks; skeletons that match the final size; animate `transform` instead of `top`/`height`.

### E3. Slow interactions (INP)
- **Symptoms:** clicks and typing feel laggy; the UI freezes after an action.
- **Detect:** Performance panel recording an interaction; look for long tasks (over 50 ms) in input delay, processing and presentation; React Profiler to see what re-rendered and why.
- **Causes:** big re-renders on each keystroke; heavy synchronous work in handlers; hydration still running; long lists; layout thrashing (reading and writing layout in loops); third-party scripts on the main thread.
- **Fix:** give feedback first, then do work (`useTransition`, `useDeferredValue`, yield with `scheduler.yield()` or `setTimeout`); narrow re-renders (state colocation, memoization where measured); virtualize long lists; move heavy work to a Web Worker or the server; batch DOM reads and writes.

---

## JavaScript and bundle size

### E4. `"use client"` too high in the tree
- **Symptoms:** large First Load JS on every route; slow hydration.
- **Detect:** `"use client"` in layouts or page-level wrappers; the bundle analyzer shows whole pages in the client bundle.
- **Causes:** marking a parent as client makes every import below it client code.
- **Fix:** push `"use client"` down to the interactive leaves; pass Server Components as `children` into client wrappers.

### E5. Heavy libraries in the client bundle
- **Symptoms:** one route ships hundreds of kilobytes; a date or chart library dominates the analyzer.
- **Detect:** `@next/bundle-analyzer` (or `next experimental-analyze` on Turbopack in recent versions); check import costs.
- **Causes:** importing whole libraries (moment, lodash, full icon sets, charting, editors, syntax highlighters); barrel files pulling in everything.
- **Fix:** use smaller alternatives or per-function imports; `optimizePackageImports` for barrel-heavy packages; load rarely used heavy components with `next/dynamic`; do the work on the server where possible (markdown, syntax highlighting, date formatting).

### E6. Server-only code leaking to the client
- **Symptoms:** database drivers, SDKs or secrets in the client bundle; build errors about `fs` or `net` in the browser.
- **Detect:** search the build output; add `import "server-only"` to server modules and see what breaks.
- **Causes:** shared utility files imported from both sides.
- **Fix:** split server and client utilities; mark server modules with `server-only` (see F6).

### E7. Duplicate packages
- **Symptoms:** two copies of React, a date library or a UI kit in the bundle; "Invalid hook call" (see G11).
- **Detect:** bundle analyzer; `npm ls <pkg>` / `pnpm why <pkg>`.
- **Causes:** mismatched version ranges, monorepo packages with their own copies.
- **Fix:** align versions, dedupe, use package manager overrides, make shared packages declare React as a peer dependency.

### E8. Hydration cost
- **Symptoms:** the page looks ready but ignores clicks for a while.
- **Detect:** long "hydrate" tasks in the Performance panel; many client components above the fold.
- **Causes:** too much client-rendered UI; large serialized props.
- **Fix:** more Server Components, smaller props, lazy-load below-the-fold interactive parts.

---

## Data and server time

### E9. Waterfalls
- See B9. Parallelize independent work and stream with Suspense.

### E10. Large RSC payloads and props
- **Symptoms:** big HTML documents; `self.__next_f.push` scripts with huge JSON; slow navigations.
- **Detect:** view source and look at payload size; check props passed to Client Components.
- **Causes:** passing entire database records or lists to client components; repeated data.
- **Fix:** select only the fields the client needs; paginate; keep large data on the server and render it there.

### E11. Slow server rendering
- **Symptoms:** high TTFB on dynamic routes.
- **Detect:** server timing logs; trace data calls; count database queries per request (N+1 patterns).
- **Causes:** uncached queries, N+1 queries, slow external APIs, everything awaited before streaming, cold starts on serverless.
- **Fix:** cache shared data, batch queries, stream slow parts with Suspense, put fast static shells first, keep functions warm or reduce bundle size of server functions.

### E12. Prefetching too much or too little
- **Symptoms:** a flood of requests when a page with many links loads; or slow navigations because nothing was prefetched.
- **Detect:** the Network panel when scrolling past links.
- **Causes:** default `Link` prefetching on huge link lists; prefetch disabled everywhere.
- **Fix:** keep default prefetching for primary navigation; limit it for long lists (`prefetch={false}` or on hover); make dynamic routes have a `loading.tsx` so partial prefetching helps.

---

## Rendering, memory and third parties

### E13. Re-render storms
- See C9. Profile with React DevTools or React Scan, then colocate state, split contexts, and memoize where measurement shows it helps. If the React Compiler is enabled, check whether it skipped a component.

### E14. Long lists
- **Symptoms:** scrolling stutters; the DOM has thousands of nodes.
- **Detect:** element count in DevTools; Performance panel.
- **Causes:** rendering every item.
- **Fix:** paginate or virtualize (TanStack Virtual); `content-visibility: auto` for long static sections.

### E15. Memory growth
- See C15.

### E16. Third-party scripts
- **Symptoms:** analytics, chat widgets and tag managers dominate main-thread time; LCP and INP degrade after marketing adds tags.
- **Detect:** Performance panel grouped by third party; Lighthouse "Reduce the impact of third-party code".
- **Causes:** scripts loaded early and synchronously.
- **Fix:** `next/script` with `afterInteractive` or `lazyOnload`; load widgets on interaction (facades); remove unused tags; Partytown-style offloading only after measuring.

### E17. Expensive animations and effects
- **Symptoms:** janky scroll or animations; high CPU on low-end devices.
- **Detect:** Performance panel shows layout or paint during animation; Rendering drawer "Paint flashing".
- **Causes:** animating `width`, `height`, `top`, `left`, `box-shadow`, `filter: blur` on large areas; scroll listeners doing layout reads.
- **Fix:** animate `transform` and `opacity`; use `IntersectionObserver` and CSS scroll-driven animations instead of scroll listeners; reduce blur areas.

### E18. Measuring in the wrong mode
- **Symptoms:** "the site is slow" reports based on `next dev`.
- **Detect:** confirm whether measurements used a production build.
- **Causes:** dev mode compiles on demand and includes extra checks.
- **Fix:** measure with `next build && next start` or the deployed site, with throttling, and compare with field data.
