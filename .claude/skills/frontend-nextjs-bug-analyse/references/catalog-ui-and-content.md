# D. UI, layout, browsers, accessibility, content and SEO

Bugs users see and feel: broken layouts, styles missing in production, images and fonts, browser differences, accessibility failures, wrong dates and numbers, translation problems, and metadata that search engines and link previews read.

## Contents

- D1–D9 CSS and layout
- D10–D13 Images and fonts
- D14–D17 Browser and device differences
- D18–D21 Accessibility
- D22–D27 Dates, numbers, text and i18n
- D28–D32 SEO, metadata and sharing

---

## CSS and layout

### D1. Horizontal scroll on mobile
- **Symptoms:** the page wobbles sideways; a gap appears on the right.
- **Detect:** in DevTools run `[...document.querySelectorAll("*")].filter(e => e.scrollWidth > document.documentElement.clientWidth)` (or outline every element); look for `100vw`, fixed widths, long unbroken strings (URLs, emails), wide tables, negative margins, transforms.
- **Causes:** `100vw` includes the scrollbar; content wider than its container.
- **Fix:** use `100%` instead of `100vw`; `min-width: 0` on flex and grid children; `overflow-wrap: anywhere` for user content; scroll containers for tables and code. Avoid `overflow-x: hidden` on body as a cover-up; it also breaks `position: sticky`.

### D2. Flex and grid children overflowing
- **Symptoms:** text doesn't truncate, cards push past their column, ellipsis never appears.
- **Detect:** flex items with long content and no `min-width: 0`; grid tracks using `1fr` with wide content.
- **Causes:** flex items default to `min-width: auto`; `1fr` is `minmax(auto, 1fr)`.
- **Fix:** `min-w-0` on the flex child; `minmax(0, 1fr)` for grid tracks; `truncate` or `line-clamp` on the text itself.

### D3. Full-height layouts broken on mobile
- **Symptoms:** a bottom bar hidden behind the browser toolbar; content jumping as the address bar shows and hides; the keyboard covering inputs.
- **Detect:** `h-screen`/`100vh` on mobile layouts; fixed bottom elements without safe-area padding.
- **Causes:** `100vh` on mobile equals the largest viewport; notches and home indicators.
- **Fix:** `100dvh` (or `svh`/`lvh` deliberately) with a fallback; `env(safe-area-inset-bottom)` padding with `viewport-fit=cover`; test with the on-screen keyboard open.

### D4. z-index doesn't work
- **Symptoms:** a dropdown or modal appears behind another element despite `z-50`.
- **Detect:** in DevTools, find the stacking contexts of both elements (parents with `transform`, `filter`, `opacity < 1`, `position` plus `z-index`, `isolation`, `will-change`).
- **Causes:** z-index only compares within the same stacking context.
- **Fix:** render overlays in a portal at the root (most component libraries do); remove the unintended stacking context; keep a small z-index scale.

### D5. `position: sticky` doesn't stick
- **Symptoms:** a sticky header scrolls away.
- **Detect:** an ancestor with `overflow: hidden/auto/scroll`; no `top` value; a parent the same height as the sticky element.
- **Causes:** sticky works within the nearest scrolling ancestor and its parent's box.
- **Fix:** remove overflow from ancestors (use `overflow: clip` where clipping is needed); set `top`; move sticky up the tree.

### D6. Tailwind classes missing in production
- **Symptoms:** a style works in dev but not in the deployed build; colors from data never apply.
- **Detect:** class names built from strings (`` `bg-${color}-500` ``); files outside Tailwind's scanned sources (packages in a monorepo, content from a CMS); Tailwind v3 `content` paths wrong; v4 `@source` missing.
- **Causes:** Tailwind generates only classes it can find as complete strings in scanned files.
- **Fix:** map values to complete class names (`{ red: "bg-red-500" }`); add sources (`@source` in v4, `content` in v3); use CSS variables or inline styles for truly dynamic values.

### D7. CSS order differs between dev and production
- **Symptoms:** a component looks different after deploy; an override wins in dev and loses in production.
- **Detect:** two stylesheets setting the same property with equal specificity; CSS imported in different orders by different routes; CSS Modules plus global CSS fighting.
- **Causes:** production bundling can reorder or chunk CSS differently.
- **Fix:** don't rely on import order between files; raise specificity on purpose or use cascade layers; keep overrides in the component that owns them; use `cn()`/`tailwind-merge` for conditional classes.

### D8. Dark mode bugs
- **Symptoms:** a white flash on load, unreadable text in one theme, images and shadows wrong in dark mode, the theme toggle mismatching hydration.
- **Detect:** reload in dark mode with throttled CPU; search for hard-coded colors (`#fff`, `bg-white`, `text-black`) outside tokens.
- **Causes:** theme chosen in an effect after first paint; colors not using tokens; `color-scheme` not set.
- **Fix:** set the theme class before paint (a tiny blocking script or `next-themes`), add `suppressHydrationWarning` to `<html>`, use semantic tokens, set `color-scheme`, render theme-dependent icons only after mount.

### D9. Scroll lock and overlays
- **Symptoms:** the page scrolls behind a modal; the layout jumps when the modal opens; iOS ignores `overflow: hidden` on body; focus escapes the dialog.
- **Detect:** test on iOS Safari; check for scrollbar-width compensation.
- **Causes:** hand-rolled modals.
- **Fix:** use accessible primitives (Radix, React Aria, native `<dialog>`) that handle scroll locking, focus trapping, `inert` and scrollbar gutters; `scrollbar-gutter: stable` to stop jumps.

---

## Images and fonts

### D10. `next/image` errors
- **Symptoms:** "hostname is not configured", "Image with src … is missing required width/height", "has fill but is missing sizes", 400 errors from the image optimizer, blurry images, "Invalid quality".
- **Detect:** read the error text; check `images.remotePatterns`, the `qualities` list (Next.js 16 restricts allowed qualities), and the parent of `fill` images.
- **Causes:** remote hosts not allowed; missing dimensions; `fill` inside a parent without `position: relative` and a size; `sizes` missing so the browser downloads a huge image.
- **Fix:** add precise `remotePatterns` (avoid wildcards, see F12); give `width`/`height` or `fill` plus a positioned parent; set `sizes` for responsive images; use allowed qualities.

### D11. LCP image slow or late
- See E1. Mark the hero image as high priority (`priority`, or `preload` in Next.js 16), don't lazy-load it, size it properly.

### D12. Fonts flashing, shifting or missing
- **Symptoms:** text appears late or in a fallback font, then jumps; icons render as squares; a font works locally but not in production.
- **Detect:** check whether fonts load through `next/font`; check `font-display`; check that the CSS variable is applied on `<html>` or `<body>`; check subsets for the languages you use.
- **Causes:** fonts loaded from a third-party stylesheet; no size-adjusted fallback; wrong subset; variable not attached.
- **Fix:** use `next/font` (self-hosted, with size-adjusted fallbacks), attach the `.variable` class at the root, include needed subsets, preload only the fonts the first view uses.

### D13. SVG and icon problems
- **Symptoms:** icons inherit the wrong color, have the wrong size, are invisible in dark mode, or are read aloud as junk by screen readers.
- **Detect:** fixed `fill` colors in SVGs; missing `viewBox`; icons without `aria-hidden` or labels.
- **Causes:** exported SVGs with hard-coded attributes.
- **Fix:** `fill="currentColor"`, keep `viewBox`, size with CSS; `aria-hidden="true"` for decorative icons and an accessible name for icon-only buttons.

---

## Browser and device differences

### D14. Safari and iOS specific bugs
- **Symptoms:** dates show "Invalid Date"; inputs zoom the page on focus; videos don't autoplay; `gap` or newer CSS missing in old Safari; fixed elements jump with the keyboard; `:hover` styles stick after tap.
- **Detect:** test on a real iPhone or a Safari simulator; check `new Date("2024-01-01 10:00")` style parsing; input font sizes below 16px.
- **Causes:** non-ISO date strings; iOS zooms inputs with small text; autoplay needs `muted playsInline`; touch devices emulate hover.
- **Fix:** parse ISO strings or use a date library; inputs at least 16px; `<video muted playsInline autoPlay loop>`; wrap hover styles in `@media (hover: hover)`.

### D15. Using features older browsers lack
- **Symptoms:** a blank page or broken widget for some users; errors like "structuredClone is not defined" or "Array.prototype.at is not a function" in monitoring.
- **Detect:** group errors by browser version in Sentry; check `browserslist`; check new APIs used without feature detection.
- **Causes:** relying on modern APIs without checking support.
- **Fix:** set the support target in `browserslist`, feature-detect or polyfill what's needed, provide fallbacks for new CSS with `@supports`.

### D16. `matchMedia`, `window` size and device checks during render
- **Symptoms:** hydration errors, the wrong layout flashing, mobile users served desktop components.
- **Detect:** `useMediaQuery` or `window.innerWidth` read during the first render; user-agent sniffing.
- **Causes:** the server doesn't know the viewport.
- **Fix:** prefer CSS media and container queries; if JS must know, render a neutral state first and update after mount; avoid UA sniffing for layout.

### D17. Touch, pointer and input mode issues
- **Symptoms:** hover-only menus unusable on touch; tiny targets; drag interactions that scroll the page; double-tap delays.
- **Detect:** test with touch emulation and a real phone; measure target size (at least 24×24 CSS px per WCAG 2.2, 44 is better).
- **Causes:** designing only for a mouse.
- **Fix:** don't hide essential actions behind hover; larger targets; `touch-action` on drag surfaces; pointer events instead of separate mouse and touch handlers.

---

## Accessibility

### D18. Elements that can't be reached or used by keyboard
- **Symptoms:** Tab skips a control; Enter or Space does nothing; focus disappears; focus trapped somewhere.
- **Detect:** unplug the mouse and use Tab, Shift+Tab, Enter, Space, Escape, arrows; search for `onClick` on `div`/`span`; `outline: none` without a replacement; positive `tabIndex`.
- **Causes:** clickable non-interactive elements; removed focus styles; custom widgets without keyboard support.
- **Fix:** use `<button>` and `<a href>`; visible `:focus-visible` styles; follow the ARIA Authoring Practices for custom widgets, or use an accessible primitive library.

### D19. Missing or wrong accessible names
- **Symptoms:** screen readers announce "button", "link", "image" or a file name; form fields with no label.
- **Detect:** axe DevTools or Lighthouse; the Accessibility pane in DevTools; `rg "<img"` without `alt`; icon buttons without `aria-label`.
- **Causes:** placeholder used as label; icon-only controls; decorative images with meaningful alt or meaningful images with empty alt.
- **Fix:** real `<label>`s, `aria-label` on icon buttons, meaningful `alt` (empty for decorative images).

### D20. Low contrast and color-only meaning
- **Symptoms:** hard-to-read text, especially on mobile in sunlight; errors shown only in red; links visible only by color.
- **Detect:** contrast checks (4.5:1 for body text, 3:1 for large text and UI components); grayscale screenshot.
- **Causes:** brand palettes used without checking.
- **Fix:** adjust tokens to pass; add icons, text or underlines alongside color.

### D21. Dynamic content not announced, and motion problems
- **Symptoms:** screen readers say nothing after a form submits, a toast appears, or results update; animations make some users ill.
- **Detect:** test with VoiceOver or NVDA; check for `aria-live` regions present before content changes; check `prefers-reduced-motion` handling.
- **Causes:** visual-only updates; live regions mounted at the same time as their content.
- **Fix:** a persistent polite live region for status messages; move focus to headings on route changes or to the first error; respect reduced motion.

---

## Dates, numbers, text and i18n

### D22. Dates off by a day or an hour
- **Symptoms:** a birthday shows the day before; events shift by an hour around daylight-saving changes; "today" differs between server and client.
- **Detect:** `new Date("2024-05-01")` (parsed as UTC midnight, then shown in local time); server rendering in UTC while the client is local; adding 24 hours instead of 1 day; month indexes starting at 0.
- **Causes:** confusing date-only values with instants; time zones; DST.
- **Fix:** store instants in UTC with an offset and date-only values as plain dates; format with an explicit `timeZone` (the user's, saved or detected); use `Temporal` (where available) or a library like date-fns-tz/Luxon; format relative and "today" dates on the client or with a known zone.

### D23. Number and money errors
- **Symptoms:** totals like `0.30000000000000004`; prices rounded wrong; `NaN`; wrong separators for the locale.
- **Detect:** floating-point arithmetic on money; `toFixed` for rounding; string concatenation instead of addition; `parseFloat` on locale-formatted strings.
- **Causes:** binary floating point; mixed types.
- **Fix:** keep money in minor units (integers) or a decimal library; format with `Intl.NumberFormat` and the currency; parse inputs carefully.

### D24. Text that breaks the layout
- **Symptoms:** a long name pushes buttons off screen; German labels overflow; emoji or combining characters cut in half; text truncated mid-word or mid-surrogate.
- **Detect:** test with worst-case data (very long words, URLs, emoji, Thai, Arabic, Chinese); `str.slice(0, n)` on user text.
- **Causes:** designs tested only with short English strings; slicing by UTF-16 code units.
- **Fix:** flexible layouts, `overflow-wrap`, `line-clamp`; truncate with `Intl.Segmenter` or CSS; leave about 30–40% extra room for translated text.

### D25. Right-to-left and mixed direction
- **Symptoms:** icons point the wrong way, margins on the wrong side, punctuation in the wrong place in Arabic or Hebrew.
- **Detect:** set `dir="rtl"` and look; search for `left`/`right`, `ml-`/`mr-`, `pl-`/`pr-`.
- **Causes:** physical CSS properties.
- **Fix:** logical properties (`margin-inline-start`, Tailwind `ms-`/`me-`/`ps-`/`pe-`/`start-`/`end-`), flip directional icons, set `dir` and `lang` on `<html>`.

### D26. Translation and locale bugs
- **Symptoms:** untranslated keys showing (`home.title`), mixed languages on one page, pluralization wrong ("1 items"), hydration errors with locale formatting, locale not kept across navigation.
- **Detect:** missing-key logging; formatting with `toLocaleString()` without an explicit locale; string concatenation of translated fragments.
- **Causes:** server and client using different locales; hand-built plurals.
- **Fix:** pass the locale explicitly to `Intl` APIs on both sides; use ICU messages for plurals and gender; whole sentences per key; keep the locale in the route or a cookie.

### D27. Character encoding and escaping
- **Symptoms:** `&amp;` or `Ã©` shown on screen; quotes doubled; HTML tags visible as text.
- **Detect:** double escaping in CMS content; wrong charset in API responses.
- **Causes:** escaping twice, or content stored with a different encoding.
- **Fix:** escape once at output (React does this by default); sanitize HTML from a CMS before rendering it as HTML (see F4); ensure UTF-8 end to end.

---

## SEO, metadata and sharing

### D28. Metadata missing or wrong
- **Symptoms:** pages share the same title; link previews show no image; titles show the template only.
- **Detect:** `curl` the page and read `<head>`; search for `metadata` exports in Client Components (not allowed); check `generateMetadata` errors; check `metadataBase` for relative Open Graph image URLs.
- **Causes:** metadata exported from a `"use client"` file; no per-page metadata; relative URLs without `metadataBase`.
- **Fix:** export `metadata`/`generateMetadata` from server files; set `metadataBase`; use title templates; add `opengraph-image` files or dynamic image routes.

### D29. Pages accidentally not indexed
- **Symptoms:** pages drop out of search; Search Console reports "Excluded by noindex" or "Blocked by robots.txt".
- **Detect:** check `robots` metadata, `robots.ts`, `X-Robots-Tag` headers, preview or staging settings leaking into production.
- **Causes:** environment-based noindex logic misconfigured.
- **Fix:** derive indexing rules from a single production flag; test production responses directly.

### D30. Soft 404s and wrong status codes
- **Symptoms:** missing pages return 200 with a "not found" message; errors return 200.
- **Detect:** `curl -I` missing URLs; check for rendering "not found" UI instead of calling `notFound()`.
- **Causes:** handling absence in the component; streaming started before the status could change.
- **Fix:** call `notFound()` before rendering content (as early as possible, ideally before any Suspense boundary streams); use `redirect`/`permanentRedirect` for moved pages.

### D31. Canonical and duplicate URLs
- **Symptoms:** search engines index URLs with tracking parameters, both trailing and non-trailing slashes, or several domains.
- **Detect:** check `alternates.canonical`, redirects between hosts and slash variants, and sitemap URLs.
- **Causes:** no canonical policy.
- **Fix:** one canonical URL per page, set in metadata and matched by redirects and the sitemap.

### D32. Content that only exists after JavaScript runs
- **Symptoms:** crawlers or link previews see empty pages; content appears only after client fetching.
- **Detect:** `curl` the page and search the raw HTML for the main content.
- **Causes:** important content fetched in client effects.
- **Fix:** render primary content on the server.
