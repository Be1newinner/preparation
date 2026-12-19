# Web fix patterns

Fix the shared component, then every page that uses it is fixed. Patterns follow the W3C ARIA Authoring Practices Guide (APG); prefer native HTML wherever it exists.

## Contents

1. Rules of ARIA
2. Page structure
3. Buttons and links
4. Forms and errors
5. Dialogs and popovers
6. Menus, tabs, accordions, comboboxes
7. Images, icons and SVG
8. Color, focus and motion
9. Single-page apps and Next.js
10. Tables, media, and other content

## 1. Rules of ARIA

1. Use a native element if one exists (`<button>`, `<a href>`, `<input type="checkbox">`, `<select>`, `<dialog>`, `<details>`).
2. Don't change native semantics (`<h2 role="button">`); wrap instead.
3. Every interactive ARIA control must work with the keyboard.
4. Never put `role="presentation"` or `aria-hidden="true"` on a focusable element.
5. Every interactive element needs an accessible name.

## 2. Page structure

- One `<main>`; `<header>`, `<nav>` (with `aria-label` if more than one), `<footer>`.
- One `<h1>` per page describing it; headings in order without skipped levels for structure (style with CSS, not heading level).
- `<html lang="...">`; `lang` on passages in another language.
- A skip link as the first focusable element: `<a href="#main" class="skip-link">Skip to content</a>` that becomes visible on focus.
- Unique `<title>` per page: "Page - Section - Site".

## 3. Buttons and links

- Actions are `<button type="button">`; navigation is `<a href>`. A `div` with `onClick` is neither: no focus, no keyboard, no role.
- Icon-only buttons need a name: `<button aria-label="Close dialog"><XIcon aria-hidden="true" /></button>`. The visible label, if any, must be part of the name (2.5.3).
- Toggle buttons expose state: `aria-pressed="true|false"`. Disclosure buttons: `aria-expanded` and `aria-controls`.
- Link text makes sense alone or with its sentence: "Download the 2026 report (PDF, 2 MB)", not "click here". Links that open a new tab say so.
- Disabled buttons: prefer keeping them focusable with `aria-disabled="true"` and an explanation, so users can learn why.
- Targets at least 24 by 24 CSS px (44 recommended for primary actions on touch).

## 4. Forms and errors

```html
<label for="email">Email</label>
<input id="email" name="email" type="email" autocomplete="email"
       aria-describedby="email-hint email-error" aria-invalid="true" required />
<p id="email-hint">We'll send the receipt here.</p>
<p id="email-error">Enter an email address like name@example.com</p>
```

- A visible `<label>` for every field; placeholder is not a label.
- Group radios and checkboxes in `<fieldset>` with `<legend>`.
- `autocomplete` tokens on personal data fields (1.3.5); `inputmode` for numeric keyboards.
- Mark required fields in text (not only an asterisk color) and with `required` or `aria-required`.
- On submit with errors: show an error summary at the top with links to each field, move focus to the summary (or the first invalid field), set `aria-invalid` and connect the message with `aria-describedby`. Keep the user's input.
- Inline validation on blur, not on every keystroke; never only by color.
- Don't ask for the same information twice in one process (3.3.7); prefill or offer "same as shipping".
- Authentication (3.3.8): allow paste and password managers (correct `autocomplete="current-password"`, `one-time-code`), offer passkeys or email links; no puzzles without an alternative.
- Confirm or allow undo for purchases, legal agreements and deletions (3.3.4).

## 5. Dialogs and popovers

- Use `<dialog>` with `showModal()` where possible: it gives focus trapping, Escape to close and an inert background. Otherwise use a well-tested library (Radix, React Aria, Headless UI) rather than writing focus traps by hand.
- On open: focus moves to the dialog (its heading or first control). Name it with `aria-labelledby` pointing at its heading.
- While open: Tab cycles inside; the page behind is inert.
- On close: focus returns to the element that opened it.
- Tooltips: show on hover and focus, dismiss with Escape, stay while hovered, contain no interactive content (use a popover for that).
- Toasts: announce with a live region; don't auto-dismiss errors or anything the user must act on; give enough time to read.

## 6. Menus, tabs, accordions, comboboxes

- **Site navigation** is a list of links in `<nav>`, not an ARIA `menu`. Use `role="menu"` only for application-style menus with arrow-key behaviour.
- **Disclosure / accordion:** a `<button aria-expanded>` controlling a region; `<details><summary>` works for simple cases.
- **Tabs:** `role="tablist"`, `role="tab"` with `aria-selected` and `aria-controls`, `role="tabpanel"`; arrow keys move between tabs, Tab moves into the panel (roving `tabindex`).
- **Combobox / autocomplete:** follow the APG combobox pattern: `role="combobox"`, `aria-expanded`, `aria-controls` to a `role="listbox"`, `aria-activedescendant` for the highlighted option; announce result counts in a live region. Prefer a tested library.
- **Custom select, slider, date picker:** prefer native or a tested library; provide a typed alternative for date pickers and sliders (2.5.7).

## 7. Images, icons and SVG

- Informative image: `alt` says what it conveys in context ("Revenue grew 40% in Q3"), not "image of chart".
- Decorative: `alt=""` (and CSS backgrounds for pure decoration).
- Linked image: `alt` describes the destination.
- Complex images (charts, diagrams): short `alt` plus a longer description or data table nearby.
- Inline SVG icons: `aria-hidden="true" focusable="false"` when next to text; otherwise `role="img"` with `<title>` or `aria-label`.
- Next.js `<Image>` still needs a meaningful `alt`.

## 8. Color, focus and motion

- Design tokens for text and UI colors that meet 4.5:1 and 3:1 in every theme; check the token pairs once, centrally.
- Focus style with `:focus-visible`, at least 2px, 3:1 against background, and an offset: `outline: 2px solid var(--focus); outline-offset: 2px;`. Never `outline: none` without a replacement.
- `scroll-padding-top` equal to the sticky header height so focused elements aren't hidden (2.4.11).
- Links inside text: underline, or 3:1 contrast with surrounding text plus a non-color cue on hover and focus.
- Respect reduced motion:
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
  }
  ```
- Never `user-scalable=no` or `maximum-scale=1` in the viewport meta tag.

## 9. Single-page apps and Next.js

- On route change: update `document.title`, move focus to the new page's `<h1>` (with `tabindex="-1"`) or main region, and announce the new page. The Next.js App Router includes a route announcer; still check focus and titles.
- Loading states: `aria-busy` on the region, and announce when content arrives ("12 results").
- Infinite scroll: provide a "Load more" button or pagination; keep the footer reachable.
- Client-rendered content must exist in the accessibility tree once rendered; test after hydration.
- Error boundaries and not-found pages need proper headings and a way back.

## 10. Tables, media, and other content

- Data tables: `<table>`, `<caption>`, `<th scope="col|row">`; don't use tables for layout. Responsive tables scroll inside a focusable, labelled region.
- Video: captions (`<track kind="captions">`), controls reachable by keyboard, no autoplay with sound.
- PDFs and documents: tagged, with real text; offer an HTML alternative for important content.
- Embedded third-party widgets (chat, maps, payment iframes): give iframes a `title`; test that they don't trap focus; report vendor issues separately.
