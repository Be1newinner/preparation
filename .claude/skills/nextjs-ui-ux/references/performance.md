# Performance users can feel

Speed is part of the design. This file covers the UI side: what to build so pages load fast, stay still and respond quickly. For diagnosing a slow page, use the companion skill `frontend-nextjs-bug-analyse`.

## Contents

1. The three numbers
2. Measure before optimizing
3. Largest Contentful Paint
4. Cumulative Layout Shift
5. Interaction to Next Paint
6. JavaScript and bundle size
7. Data and rendering
8. Re-renders
9. Perceived performance

## 1. The three numbers

Core Web Vitals, judged at the 75th percentile of real visits:

| Metric | Measures | Good | Poor |
| --- | --- | --- | --- |
| LCP (Largest Contentful Paint) | when the main content appears | ≤ 2.5 s | > 4 s |
| INP (Interaction to Next Paint) | how fast the page responds to input | ≤ 200 ms | > 500 ms |
| CLS (Cumulative Layout Shift) | how much the page jumps | ≤ 0.1 | > 0.25 |

Also watch Time to First Byte (TTFB) and the total JavaScript shipped per route.

## 2. Measure before optimizing

- Judge on a production build (`next build && next start`), never `next dev`.
- Lab: Lighthouse and the DevTools Performance panel with CPU (4×) and network (Slow 4G) throttling, cache disabled, extensions off.
- Field: real-user data (Vercel Speed Insights, the `web-vitals` library, `useReportWebVitals`, Chrome UX Report). Field data decides; lab data explains.
- Without runtime evidence, say "likely cause", not "this is failing".
- Change one thing, measure again, keep it only if it helped.

## 3. Largest Contentful Paint

- The LCP element (usually the hero image or headline) must be in the server-rendered HTML, discoverable without JavaScript, and prioritized: `priority`/`preload` on `next/image`, correct `sizes`, modern formats (AVIF/WebP, automatic with `next/image`).
- Never lazy-load the LCP image, and never hide the hero behind a client-only component, a fade-in from `opacity: 0`, or a loading spinner.
- Keep TTFB low: static or cached rendering where possible, stream the rest with Suspense, avoid request waterfalls on the server, and keep proxy/middleware work light.
- Preconnect to the origins the LCP resource needs; self-host fonts with `next/font`.
- LCP breaks down into TTFB, resource load delay, resource load time and render delay. Find which part dominates before fixing.

## 4. Cumulative Layout Shift

- Reserve space for everything that loads later: images (`width`/`height` or `fill` in a sized box), embeds and ads (`min-height` or `aspect-ratio`), banners and cookie notices (overlay or reserved slot).
- Skeletons match the final content's size and layout exactly.
- Load fonts through `next/font` so fallback metrics match. Use `tabular-nums` for changing numbers so widths don't jitter.
- Don't insert content above what the user is reading unless they asked (a "3 new posts" pill instead of pushing the feed).
- Animate with `transform`, not by changing size or position properties.
- Shifts after interaction matter too: a validation message pushing the submit button, a "Copied!" label resizing a button. Reserve room or overlay.
- Movement the user just asked for (opening an accordion) is not a shift.

## 5. Interaction to Next Paint

- Keep event handlers short. Update the visible state first, defer the rest (`startTransition`, `useDeferredValue`, `requestIdleCallback`, `scheduler.yield()` where available).
- Break up long tasks (over 50 ms). Move heavy computation to a Web Worker.
- Keep inputs cheap: uncontrolled inputs where possible, or make the controlled update tiny and defer the expensive render.
- Virtualize long lists (`virtua`, TanStack Virtual) or use `content-visibility: auto` for long off-screen sections.
- Avoid layout thrashing: batch DOM reads, then writes.
- Third-party scripts are a common cause of poor INP; load them late.

## 6. JavaScript and bundle size

- Server Components ship no JavaScript; keep `"use client"` on leaves.
- Import directly instead of through barrel files (`import { X } from "lib/x"`, not `from "lib"`), or use `optimizePackageImports` for libraries known to need it.
- Load heavy, below-the-fold or on-demand components with `next/dynamic` or `import()` (editors, charts, maps, emoji pickers, syntax highlighters).
- Load analytics and widgets after hydration.
- Preload on intent: start loading a heavy module on hover or focus of its trigger.
- Check route sizes with the build output and a bundle analyzer; look for duplicates and server-only libraries that leaked into client bundles.

## 7. Data and rendering

- Fetch on the server, close to the data, in parallel (`Promise.all`, or start promises before awaiting).
- Deduplicate per-request reads with `React.cache()`; cache cross-request data with the framework's caching (`"use cache"`, `fetch` cache options, `unstable_cache` in older versions) and tag it for precise revalidation.
- Pass Client Components only the fields they render, not whole records (it all ends up in the HTML payload).
- Use `after()` for work that doesn't affect the response (logging, analytics).
- Static where possible, dynamic where needed, streamed with Suspense in between.

## 8. Re-renders

- Measure first (React DevTools Profiler, React Scan). Don't memoize speculatively; the React Compiler, if enabled, handles most of it.
- Derive values during render instead of syncing them into state with effects.
- Keep state as low in the tree as possible; split contexts so a frequently changing value doesn't re-render everything.
- Don't define components inside components; hoist static JSX and default objects.
- Use functional `setState` for updates based on previous state, and refs for values that change often but don't render (pointer position, timers).
- Use `startTransition` for non-urgent updates (filtering a big list) so typing stays responsive.

## 9. Perceived performance

- Respond to every action within about 100 ms, even if only with a pressed state or a pending label.
- Use optimistic updates for actions that nearly always succeed.
- Show the layout instantly (layouts persist, `loading.tsx` shows skeletons) and stream content in.
- Avoid spinner flicker: delay showing loaders briefly and keep them visible a minimum time.
- Prefetch likely next pages (`<Link>` does this in production).
- Keep mutation round trips under about 500 ms where possible; beyond that, show progress.
