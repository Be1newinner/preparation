# Engineering floor

The rules every page meets unless the user explicitly asks otherwise. They keep a page usable, accessible and stable. They do not make it beautiful: that is the job of `design-direction.md`, `landing-pages.md` and `visual-review.md`. Check both.

## Contents

1. Structure and semantics
2. System
3. Interaction
4. Motion
5. Loading and stability
6. Content
7. Accessibility
8. Brand and store assets

## 1. Structure and semantics

- Navigation uses `<Link>` or `<a href>`, so open-in-new-tab, middle-click and prefetch work. Actions use `<button type="button">`. Never a clickable `<div>`.
- One `<h1>` per page, headings in order, landmarks (`header`, `nav`, `main`, `footer`), and a "Skip to content" link on sites with long navigation.
- Every page sets a specific `<title>` and description through the Metadata API.
- Native HTML before ARIA. ARIA only fills gaps native elements cannot.

## 2. System

- No raw hex colors, arbitrary pixel sizes or one-off spacing in components. Use tokens (`bg-background`, `text-muted-foreground`, `var(--space-4)`), so dark mode and theming work by default.
- Spacing on a 4 px grid with distinct steps: gap inside a control < gap between related items < gap between sections.
- Radii are nested: a child's radius is no larger than its parent's.
- One icon family. Never emoji as icons.

## 3. Interaction

- Every focusable element shows a visible `:focus-visible` ring that nothing (sticky header, overlay) covers.
- Hit targets are at least 24 × 24 CSS px, and 44 × 44 on touch layouts. Grow the hit area, not the visual.
- Every element that looks interactive is interactive, and everything interactive works with the keyboard. Decorative mock-ups of the product (chips, buttons inside a phone frame) must not look like live controls on the page: mark them `aria-hidden`, drop pointer styles, and keep them visibly inside the frame.
- Never disable zoom. Inputs are at least 16 px on mobile so iOS Safari does not zoom on focus.
- Never block paste. Never pre-disable a submit button; validate on submit and focus the first error.

## 4. Motion

- Animate `transform` and `opacity`. Never `transition: all`.
- Frequent actions (typing, keyboard shortcuts, menu toggles used all day) get no animation or almost none.
- Never animate from `scale(0)`; start from about `0.95` with `opacity: 0`. Use `ease-out` for entering UI, never `ease-in`.
- Honor `prefers-reduced-motion` in the same change that adds the animation.

## 5. Loading and stability

- Nothing jumps. Images and embeds reserve space (`width`/`height`, `fill` + `sizes`, or `aspect-ratio`). Skeletons match the final layout. Fonts load through `next/font`.
- The main content of a page is server-rendered HTML. Client-only rendering is for widgets that truly need the browser.
- Loading indicators have a short delay before showing and keep the button's label ("Saving…").

## 6. Content

- Buttons say what they do ("Save changes", not "Submit"), and the result uses the same verb ("Saved").
- Errors say what happened and how to fix it, next to the field. Empty states invite the next action.
- Dates, numbers and currency use `Intl` with an explicit locale (and time zone where it matters).
- Never invent data, metrics, testimonials or logos. Use obvious placeholders like `[price]` while building when real content is missing, and list every one that remains for the user before you finish (see the ship gate in `visual-review.md` §6). A placeholder that reaches a visitor is a bug.

## 7. Accessibility

- Text and essential icons meet WCAG contrast (4.5:1 for body text, 3:1 for large text and UI parts) in light and dark mode. Color is never the only signal.
- Icon-only buttons have an `aria-label`. Dialogs have a title, trap focus and return it on close.
- Status changes (toasts, inline validation, "3 results") are announced with a polite live region.

## 8. Brand and store assets

- Use official artwork for third-party marks. The Google Play badge comes from Google's Partner Marketing Hub in the visitor's language; never redraw it, recolor it or rebuild it as a styled button. It is at least 28 px tall on screen, with clear space of a quarter of its height around it, and at least as large as any other store badge beside it. The App Store badge has similar rules from Apple.
- Use the product's real logo and app icon files, in their real colors.
