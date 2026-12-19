# Review checklist

Use this to review a page you just built or to audit an existing app. For anything visual, start with screenshots and the rubric in `visual-review.md`; this list names what you see and covers the code. Findings go in `file:line - problem → fix` form, grouped by file, most severe first. Name the tell when one applies. Skip explanations unless the fix is not obvious.

## Contents

1. Fast pass (every page)
2. The 36 tells of generic, generated web UI
3. Grep checks
4. Things only a running browser shows
5. Output format

## 1. Fast pass (every page)

**Task**
- [ ] The page's purpose and primary action are clear in two seconds at 375 px and 1280 px.
- [ ] Every enabled control does what it says; nothing looks clickable that isn't.

**Structure**
- [ ] Navigation is `<Link>`/`<a>`; actions are `<button>`; no clickable `<div>`.
- [ ] One `<h1>`, ordered headings, landmarks, a specific `<title>` and description.
- [ ] Valid HTML nesting (no block inside `<p>`, no interactive inside interactive).

**System**
- [ ] No raw hex, palette utilities (`bg-blue-500`) or arbitrary values (`p-[13px]`) in components.
- [ ] Spacing has distinct steps; one page gutter; radii nested and consistent.
- [ ] Dark mode is designed, not inverted, and has no flash on load.
- [ ] Existing components (shadcn/ui or the project's own) used before custom markup.

**Next.js**
- [ ] `"use client"` only on interactive leaves; providers placed deep.
- [ ] Loading, error and not-found states exist (`loading.tsx`/`<Suspense>`, `error.tsx`, `not-found.tsx`).
- [ ] Images via `next/image` with dimensions or `fill` + `sizes`; hero has `priority`/`preload`.
- [ ] Fonts via `next/font`; third-party scripts deferred.
- [ ] Shareable state (filters, tabs, pagination, search) is in the URL.

**Interaction and motion**
- [ ] Full keyboard path; visible `:focus-visible`; focus trapped and returned in overlays.
- [ ] Targets ≥ 24 px (44 px on touch); hover-only actions have another path.
- [ ] Motion passes the frequency gate; only `transform`/`opacity`; reduced motion handled.

**Content and accessibility**
- [ ] Contrast passes in both modes; color is never the only signal.
- [ ] Icon-only buttons named; dialogs titled; async updates announced.
- [ ] Forms: labels, autocomplete, inline errors, focus on first error, paste allowed, submit not pre-disabled.
- [ ] Loading, error, empty and content states all designed; long and missing data handled.
- [ ] Buttons name their action; errors give a fix; no invented data or filler copy.
- [ ] Dates and numbers via `Intl` with explicit locale/time zone.

**Performance**
- [ ] No layout shift on load or interaction; skeletons match content.
- [ ] Heavy client libraries loaded on demand; no barrel imports of big libraries in client code.
- [ ] Long lists virtualized or paginated.

## 2. The 36 tells of generic, generated web UI

These are review prompts, not blanket bans. Flag a tell when it hurts the task, readability, accessibility or performance, or when it appears only because it is the default.

| # | Tell | What you see | Instead |
| --- | --- | --- | --- |
| 1 | The gradient hero | Purple/indigo/blue gradient behind a vague headline, the real product below the fold | Lead with what the product does and show it |
| 2 | Big number, small label | Stat row ("10x faster", "99.9%") with no source | Real, sourced numbers, or none |
| 3 | The SaaS card kit | Every section in identical rounded, shadowed cards; cards in cards | Group with space and type; cards only for distinct objects |
| 4 | One radius on everything | `rounded-2xl` on buttons, inputs, cards and pages alike | A small radius scale tied to element size, nested |
| 5 | Shadow soup | `shadow-lg` everywhere, grey shadows on colored backgrounds | Two or three elevation levels; tinted or no shadows |
| 6 | Border on everything | A 1 px grey border around every container | Borders only where they separate something |
| 7 | Eyebrow labels | Tracked ALL-CAPS label above every heading | Only where the label carries information |
| 8 | Accent word | One word of each headline in a gradient, italic or color | Let the whole headline carry the type treatment |
| 9 | Fake sequence | `01 / 02 / 03` on items that aren't steps | Numbers only for real sequences |
| 10 | Middle-dot meta | `A · B · C` strings and `→` on every link | Plain labels; arrows only where they mean "go" |
| 11 | One font everywhere | Inter or the system default with no scale | A deliberate family and a real type scale |
| 12 | Uniform padding | The same 24 px around and between everything | Distinct spacing steps that show grouping |
| 13 | Scroll reveal everywhere | Every section fades and slides up on scroll | Content that is simply there; one considered moment |
| 14 | Hover lift on every card | Cards translate up with a bigger shadow on hover | Hover feedback only on things that are clickable |
| 15 | Glass and glow | Frosted panels and blurred color blobs as decoration | Decoration that comes from the subject, if any |
| 16 | The div button | `<div onClick>` or `<span>` as buttons and links | `<button>` and `<Link>` |
| 17 | Spinner city | A full-page spinner before every view | Layout-matched skeletons with Suspense streaming |
| 18 | Layout jump | Content shifting as images, fonts and data arrive | Reserved space, `next/image`, `next/font` |
| 19 | The disabled submit | Submit greyed out until the form is valid, no explanation | Enabled submit, inline errors, focus first error |
| 20 | Placeholder as label | Grey placeholder text instead of a label | A visible `<label>`; placeholder as an example |
| 21 | Emoji icons | ✨ 🚀 ⚡ as feature or nav icons | One icon family |
| 22 | Filler copy | "Elevate your workflow", "Seamless", "Unleash", lorem ipsum, "John Doe" | Specific copy from the brief; a marked placeholder while building, listed for the user and gone before shipping |
| 23 | Generic buttons | "Submit", "Get started", "Learn more" everywhere | Labels that name the action and result |
| 24 | Dead-end states | Blank lists, "Error" with no action, a 404 with only a logo | Empty, error and not-found states with a next step |
| 25 | The calm-app look | Lavender or pale wash, indigo accent, a soft glowing orb or blob as the hero image | A palette and image taken from the product and its brand |
| 26 | Icon tile grid | Six or eight features, each a small icon in a tinted rounded square, title and one line | Rank the features; show two or three properly, in the product |
| 27 | The landing-page stack | Hero, logo row, feature grid, three steps, trust cards, CTA band, FAQ, footer, all equal weight | A section plan where each section has its own form (`landing-pages.md` §4) |
| 28 | Pale section washes | Sections told apart only by alternating near-white tints | Real contrast of scale and value: one dark or full-bleed section, big type, open space |
| 29 | Interchangeable hero | A competitor's logo would fit; the hero says a category, not this product | Pass the swap test in `visual-review.md` §3 |
| 30 | Abstract art instead of product | Shapes, orbs or illustrations where an app or product screen should be | Real screens, the product in use, or the most characteristic thing in its world |
| 31 | Fake controls in mock-ups | Chips, toggles or buttons inside a decorative mock that look tappable but do nothing | Make it a real, working demo, or make it plainly a picture (`aria-hidden`, no hover or pointer) |
| 32 | Brand mismatch | App icon or logo in one color family, site in another | Derive the palette from the logo and product screens |
| 33 | Imitation store badge | A hand-built "Get it on Google Play" or App Store button | The official badge artwork, used as the store's rules say |
| 34 | Shipped placeholder | `[Company legal name]`, `[price]`, `TODO`, "Lorem" or `example.com` visible on the live page | Fill it, or list it for the user and keep it off the live page (`visual-review.md` §6) |
| 35 | Text-only page | Only the hero has an image; every other section is a heading and paragraphs on a colored band | A visual for every section (`visual-assets.md`): screens, SVG illustration or diagram, licensed photos |
| 36 | Thin page | Five or six short sections; main features mentioned only in a list; no look inside the product | Research the category's pages and meet the depth in `section-research.md` §5 |

## 3. Grep checks

Run from the app root and review each hit; not every hit is a bug.

```bash
# Raw colors and arbitrary values in components
rg -n '#[0-9a-fA-F]{3,8}\b' app components --glob '*.{tsx,jsx}'
rg -n '\b(bg|text|border|ring)-(red|blue|green|gray|slate|zinc|purple|indigo)-[0-9]{2,3}\b' app components
rg -n '\[[0-9.]+px\]' app components

# Clickable non-buttons and nested interactive elements
rg -n '<div[^>]*onClick' app components
rg -n '<span[^>]*onClick' app components

# Images and fonts outside Next.js helpers
rg -n '<img ' app components
rg -n 'fonts.googleapis.com' app

# Animation problems
rg -n 'transition:\s*all|transition-all' app components styles
rg -n 'scale\(0\)|scale-0\b' app components
rg -n 'prefers-reduced-motion|motion-reduce' app components styles   # expect hits if anything animates

# Accessibility smells
rg -n 'outline:\s*none|outline-none' app components                    # needs a focus-visible replacement
rg -n 'user-scalable=no|maximum-scale=1' app
rg -n 'onPaste=.*preventDefault' app components
rg -n 'aria-hidden="true"[^>]*(href|onClick)' app components

# Client boundaries and navigation
rg -n '"use client"' app | wc -l
rg -n 'router\.push\(' app components                                  # should most be <Link>?
rg -n 'useSearchParams' app components                                 # each needs a Suspense boundary above

# Copy tells
rg -n -i 'elevate|seamless|unleash|supercharge|lorem ipsum|john doe' app components content
rg -n '>\s*Submit\s*<' app components

# Placeholders that must never reach a visitor (the full ship gate is in visual-review.md §6)
rg -n '\[[A-Z][A-Za-z ]{2,40}\]' app components content
rg -n -i 'TODO|FIXME|example\.com|company name' app components content
```

## 4. Things only a running browser shows

- How it looks: screenshots at 375 and 1440 px scored with the rubric in `visual-review.md`. Code review alone cannot tell you a page looks generic.
- Tab order, focus visibility and focus return after closing overlays.
- Layout shift during a throttled, cache-disabled load at phone width.
- Flash of the wrong theme or unstyled text on first load.
- Hydration warnings in the console.
- How the page looks at 200% zoom, in forced-colors mode and with reduced motion.
- Screen reader output for the primary task.
- Real tap targets on a phone and hover states that stick after a tap.

## 5. Output format

```
app/(marketing)/page.tsx
- 42 - Hero image lazy-loads and has no sizes (LCP) → add priority/preload and sizes="100vw"
- 77 - [Tell 13] every section wrapped in FadeUp → remove; keep one reveal on the demo
components/pricing-card.tsx
- 18 - <div onClick> navigates to /checkout → <Link href="/checkout">
- 31 - bg-indigo-500 hardcoded → bg-primary
```

End with what you could not check (for example "did not run a screen reader" or "no production build available").
