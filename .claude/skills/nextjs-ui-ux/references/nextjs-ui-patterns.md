# Next.js UI patterns (App Router)

How the App Router's building blocks turn into good UX. Versions matter: check `next` and `react` in `package.json`, and on Next.js 16.3+ read the bundled docs in `node_modules/next/dist/docs/` before relying on any API below.

## Contents

1. Server and Client Components for UI
2. Layouts, templates and route groups
3. Loading, streaming and Suspense
4. Errors and not-found
5. Navigation: Link, prefetch, active states, scroll
6. URL as state
7. Forms and mutations with Server Actions
8. Images
9. Fonts
10. Metadata, titles and social cards
11. Modals, drawers and intercepting routes
12. View transitions
13. Third-party scripts

## 1. Server and Client Components for UI

- Components in `app/` are Server Components by default. They render to HTML, ship no JavaScript, and can read data directly.
- Add `"use client"` only to the smallest component that needs state, effects, event handlers, refs to DOM nodes or browser APIs. A page can be a Server Component that renders one small client island (a toggle, a carousel, a form).
- Pass Server Components into Client Components as `children` or other props to keep them on the server: `<ClientTabs>{<ServerContent />}</ClientTabs>`.
- Props crossing into a Client Component must be serializable: plain objects, arrays, strings, numbers, Dates, Maps/Sets, promises, Server Actions. Not class instances or regular functions. Pass the minimum the client needs, not whole database rows.
- Context providers are Client Components. Render them as deep as possible (around the part that needs them), not around the whole `<html>`, so more of the tree stays static.
- Keep server-only code (database clients, secrets) in modules that import `server-only`, so an accidental client import fails the build.

## 2. Layouts, templates and route groups

- `layout.tsx` wraps a segment and persists across navigation inside it: put shared chrome (header, sidebar) there so it doesn't re-render or lose state.
- Layouts don't re-render on navigation between their children, and they can't read the current page's `searchParams`. For UI that must reset on every navigation (an entrance animation, a per-page form), use `template.tsx` or move the logic into the page.
- Route groups `(marketing)`, `(app)` give different sections different layouts without changing URLs.
- The root layout must render `<html lang="…">` and `<body>`. Set `lang` correctly; screen readers and translation depend on it.

## 3. Loading, streaming and Suspense

- `loading.tsx` wraps a segment's page in `<Suspense>`: the layout shows instantly and the fallback shows while the page's data loads. Navigation feels immediate.
- Prefer several smaller `<Suspense>` boundaries around independent slow parts over one boundary around the whole page, so fast content appears first. Group parts that should appear together so the page doesn't pop in piece by piece.
- Fallbacks are skeletons with the same size and layout as the real content, never a centered spinner in an empty page. A layout-matched skeleton prevents layout shift.
- Start independent data requests in parallel (`Promise.all`, or start promises early and await them deep in the tree) so a slow request doesn't block a fast one.
- `useSearchParams()` in a Client Component needs a `<Suspense>` boundary above it, or the whole route falls back to client rendering.
- With Cache Components enabled (Next.js 16), anything that reads request data (`cookies()`, `headers()`, `searchParams`, uncached fetches) must sit inside `<Suspense>` or be cached with `"use cache"`; the static shell renders instantly and the dynamic parts stream in.

## 4. Errors and not-found

- `error.tsx` is a Client Component that catches errors in its segment's page and children. It receives `error` and a retry function (`reset`; check the bundled docs for your version's exact props). Give it a clear message in the interface's voice and a real recovery action.
- An `error.tsx` does not catch errors thrown by the `layout.tsx` of the same segment; that goes to the parent's boundary. `global-error.tsx` catches root layout errors and must render its own `<html>` and `<body>`.
- `not-found.tsx` renders when `notFound()` is called. Make it useful: say what was not found, offer search or the closest parent page.
- Forms show validation errors inline (returned from the Server Action), not through `error.tsx`. Error boundaries are for unexpected failures.
- Never show raw error messages or stack traces to users in production.

## 5. Navigation: Link, prefetch, active states, scroll

- Use `<Link href>` for every internal navigation. It renders a real `<a>`, so middle-click and "open in new tab" work, and it prefetches routes in production when they enter the viewport.
- Never `router.push` from an `onClick` on a `<div>` or `<button>` for plain navigation.
- Mark the current page in navigation with `aria-current="page"` (read the path with `usePathname()` in a small client component) and a visible, non-color-only style.
- Prefetching is production-only; judge navigation speed on `next build && next start`, not `next dev`.
- For long pages with anchors, set `scroll-margin-top` on headings so a sticky header doesn't cover them.
- Back and Forward should restore scroll position and state. Keep list filters and pagination in the URL so they survive.
- Use `<a>` (not `<Link>`) for external sites, downloads and links to non-Next pages; add `rel="noopener noreferrer"` when using `target="_blank"`, and tell users a link opens a new tab if it does.

## 6. URL as state

If a user might share it, bookmark it, refresh it or press Back to undo it, it belongs in the URL: filters, sort, search query, tab, page number, selected item, open panel.

- Read it with the page's `searchParams` prop on the server, or `useSearchParams()` on the client.
- Update with `<Link>` or `router.replace` (for typing-driven updates like search, so history isn't flooded) and `router.push` (for deliberate steps).
- A small library such as `nuqs` gives typed, debounced URL state.
- Keep ephemeral UI (hover, an open tooltip) out of the URL.

## 7. Forms and mutations with Server Actions

- Use a real `<form action={serverAction}>`. It works before JavaScript loads (progressive enhancement) and the browser handles Enter-to-submit.
- Show pending state with `useFormStatus` (inside the form) or `useActionState`'s pending flag. Keep the button's label and add a spinner or "Saving…"; disable it only while the request is in flight.
- Return field errors from the action and render them next to each field, with `aria-invalid` and `aria-describedby`. Keep the user's input on error.
- Use `useOptimistic` for actions that almost always succeed (likes, toggles, adding a list item); roll back and explain on failure.
- After a mutation, refresh what changed (`revalidatePath`, `revalidateTag`/`updateTag` per your version, or `refresh()`), then `redirect()` if the flow moves on. `redirect()` works by throwing, so don't call it inside a `try` block that swallows errors.
- Server Actions are public HTTP endpoints. Validate input and check authorization inside every action, even if the button is hidden.

## 8. Images

Use `next/image` for content images.

- Always give `width` and `height` (intrinsic aspect ratio) or `fill` inside a positioned parent with a fixed size or `aspect-ratio`. This reserves space and prevents layout shift.
- With `fill` or responsive layouts, set `sizes` to describe the rendered width (`sizes="(min-width: 1024px) 50vw, 100vw"`); without it the browser may download an image far larger than needed.
- Mark the one or two images that are likely the Largest Contentful Paint (the hero) with `priority` (renamed `preload` in Next.js 16). Everything else lazy-loads by default.
- Remote images need their hosts in `images.remotePatterns` in `next.config`. Newer versions also require listing allowed `qualities` and `localPatterns` for local images with query strings.
- Use `placeholder="blur"` for large photos where a blur-up helps; skip it for small icons.
- Write `alt` that says what the image communicates in context; use `alt=""` for decorative images.
- Use SVG or an icon component for icons, not `next/image`.

## 9. Fonts

Load fonts with `next/font` (`next/font/google` or `next/font/local`). It self-hosts the files, removes the external request, and applies size-adjusted fallbacks so text doesn't jump when the font arrives.

- Declare fonts once (in the root layout or a `fonts.ts`), expose them as CSS variables (`variable: "--font-display"`), and map those into tokens.
- Use variable fonts or list only the weights you use, and only the subsets you need.
- Avoid loading the same family in several places; each call is a separate font file.

## 10. Metadata, titles and social cards

- Export `metadata` or `generateMetadata` from each page and layout. Use a title template in the root layout (`title: { template: "%s · Product", default: "Product" }`) so every page gets a specific title.
- Set `description`, Open Graph and Twitter images (`opengraph-image.tsx` can generate them), canonical URLs and `robots` where needed.
- Set the viewport and `themeColor` through the `viewport` export, not a hand-written `<meta>`.
- Provide an `icon` and `apple-icon` in `app/`.

## 11. Modals, drawers and intercepting routes

- A modal that represents content (a photo, an item detail) can be an intercepting route rendered into a parallel route slot (`@modal/(.)photo/[id]`). Clicking opens it over the list with a shareable URL; refreshing that URL shows the full page.
- Every parallel route slot needs a `default.tsx`, or hard navigation and refresh fail.
- Close modals with `router.back()` so Back behaves as users expect.
- Any modal must trap focus, close on Escape, return focus to its trigger, have a title, and set `overscroll-behavior: contain` so scrolling inside doesn't scroll the page.
- Use a sheet or drawer for secondary tasks on mobile and a dialog on desktop when the content is the same.

## 12. View transitions

The View Transitions API (and React's `<ViewTransition>` component where your React and Next.js versions support it) can animate between pages and states with shared elements.

- Use it for navigation that benefits from continuity: list to detail, tab to tab, a thumbnail growing into a hero.
- Give shared elements a stable, unique `view-transition-name`.
- Keep transitions short (150–300 ms) and honor `prefers-reduced-motion` by disabling or reducing them.
- It's progressive enhancement: navigation must work without it.

## 13. Third-party scripts

- Load analytics, chat widgets and tag managers with `next/script` using `strategy="afterInteractive"` or `"lazyOnload"`, never blocking the first render. Use `@next/third-parties` helpers where they exist.
- Load heavy client-only widgets (maps, editors, charts) with `next/dynamic` or a dynamic `import()` when they are needed, not in the first bundle.
- Each third-party script must earn its cost in Interaction to Next Paint and bytes.
