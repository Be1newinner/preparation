# Accessibility, forms and content

The quality floor every page meets, and how to write the words in it. Target WCAG 2.2 AA and follow the WAI-ARIA Authoring Practices for custom widgets.

## Contents

1. Semantics and structure
2. Names, labels and images
3. Keyboard and focus
4. Color, contrast and zoom
5. Dynamic content and announcements
6. Forms
7. The four states
8. Writing interface copy
9. Internationalization
10. Testing accessibility

## 1. Semantics and structure

- Native elements first: `<button>`, `<a href>`, `<label>`, `<input>`, `<select>`, `<table>`, `<dialog>`, `<details>`. Add ARIA only when no native element does the job. Wrong ARIA is worse than none.
- One `<h1>`; headings in order without skipping levels; headings describe the section below them.
- Landmarks: `<header>`, `<nav aria-label>`, `<main>`, `<aside>`, `<footer>`. Exactly one `<main>`.
- A "Skip to content" link as the first focusable element on sites with repeated navigation.
- Lists are `<ul>`/`<ol>`; tabular data is a `<table>` with `<th scope>` and a caption.
- DOM order matches visual order. Don't reorder with CSS (`order`, absolute positioning) in a way that breaks reading and tab order.
- Valid nesting: no `<div>` or `<p>` inside `<p>`, no `<a>` inside `<a>`, no `<button>` inside `<button>` or `<a>`. Invalid nesting is also a top cause of hydration errors.

## 2. Names, labels and images

- Icon-only buttons and links have an `aria-label` that says the action ("Close dialog", "Delete invoice"). Hide the icon with `aria-hidden="true"`.
- Link text makes sense out of context; avoid lone "Click here" or "Read more" (add context with visually hidden text if the design needs short labels).
- Images: `alt` says what the image communicates; decorative images get `alt=""`. Don't start with "Image of".
- Dialogs, sheets and drawers have an accessible title (visually hidden if needed) and description where useful.
- Visual layouts can omit visible labels, but accessible names must still exist. Check them in the browser's accessibility tree.
- Media: captions for speech, transcripts for audio-only content, keyboard-operable controls. Never autoplay with sound.

## 3. Keyboard and focus

- Tab through every page. Order is logical, nothing is unreachable, nothing traps focus except an open modal.
- Visible `:focus-visible` ring on everything focusable, at 3:1 contrast, not hidden by sticky elements (use `scroll-padding-top` for sticky headers).
- Custom widgets follow the APG keyboard model: arrow keys inside menus, tabs, radio groups and listboxes; Escape closes; Home/End jump.
- Use `inert` on content behind an open modal (most dialog primitives do this).
- After route changes in a single-page app, focus and announcements should land sensibly. Next.js moves focus and announces the new page's title on navigation; keep titles accurate so this works.
- Keyboard shortcuts don't hijack single letters while typing, and respect non-QWERTY layouts. Show platform-specific symbols (⌘ on macOS, Ctrl elsewhere).

## 4. Color, contrast and zoom

- Contrast: 4.5:1 for body text, 3:1 for large text (24 px, or 18.66 px bold), icons, focus rings and control borders that convey meaning. Check both light and dark mode, and disabled-looking but still-active controls.
- Interactive states increase contrast (hover, active, focus are stronger than rest).
- Never use color alone: add text, icons, patterns or underlines (links in body text keep an underline).
- Never disable zoom (`maximum-scale=1`, `user-scalable=no`). The page reflows at 320 px width and 200% zoom without horizontal scrolling for text.
- Use `rem` for font sizes so user font-size settings work.
- On Windows, native `<select>` options need explicit `background-color` and `color` in dark themes.

## 5. Dynamic content and announcements

- Announce async updates with a polite live region (`role="status"` or `aria-live="polite"`): toasts, "Saved", search result counts, inline validation summaries. Use `role="alert"` only for urgent errors.
- The live region must exist in the DOM before the message is inserted.
- Loading states have an accessible name ("Loading invoices…"); spinners alone are invisible to screen readers.
- Don't move focus unexpectedly when content updates in the background.

## 6. Forms

- Every control has a visible `<label>` (clicking it focuses the control). Placeholders are examples, not labels: `+1 (555) 123-4567`, ending with an ellipsis when they invite input ("Search…").
- Use the right `type`, `inputMode` and `autoComplete` (`email`, `tel`, `one-time-code`, `current-password`, `new-password`, `street-address`) and meaningful `name`s, so autofill, password managers and mobile keyboards work.
- Turn off `spellCheck` and auto-capitalization for emails, usernames and codes.
- Never block typing or paste. Accept the input, then validate and explain.
- Don't pre-disable the submit button. Let people submit, then show every error next to its field, link a summary to the fields on long forms, and move focus to the first invalid field.
- Mark invalid fields with `aria-invalid="true"` and connect the message with `aria-describedby`. Keep what the user typed.
- Validate on blur or submit, not on every keystroke while the user is still typing.
- Enter submits single-field forms; in a `<textarea>`, Enter adds a line and Cmd/Ctrl+Enter submits.
- While submitting: keep the label, show progress ("Saving…"), disable only during the request, and make the request idempotent so a double submit doesn't duplicate.
- Trim trailing whitespace from text-replacement and autofill input before validating.
- Warn before leaving a page with unsaved changes.
- Group related radios and checkboxes in `<fieldset>` with a `<legend>`.
- Inputs are at least 16 px on mobile.
- Accept one-time codes pasted whole; support `autocomplete="one-time-code"`.

## 7. The four states

Every data view designs all four, plus partial states where they matter:

- **Loading:** a skeleton shaped like the content, shown after a short delay (about 150–300 ms) and kept long enough not to flicker. In the App Router, `loading.tsx` and `<Suspense>` handle this.
- **Error:** what went wrong in plain words, and a recovery action (Retry, Go back, Contact support). Never a dead end.
- **Empty:** why it's empty and the next action ("No invoices yet. Create your first invoice."). Distinguish "nothing yet" from "no results for this filter" (offer to clear filters).
- **Content:** with realistic data, including one item, many items, very long names and missing optional fields.

Also design: offline or slow network, permission denied, partial data, and success.

## 8. Writing interface copy

Words are design content. They exist to make the interface easier to understand and use.

- Write from the user's side, in their words. A user "manages notifications", not "configures webhooks".
- Active voice and plain verbs. Buttons say exactly what happens: "Save changes", "Send invoice", "Delete project". Not "Submit", "OK", "Continue" when something more specific fits.
- An action keeps its name through the flow: the "Publish" button produces a "Published" toast.
- Errors explain what happened and how to fix it, without apologizing or blaming: "Your card was declined. Try another card or contact your bank." Not "Oops! Something went wrong."
- Empty states invite action. Success messages confirm the result specifically.
- Sentence case for buttons, headings and labels by default (Vercel's own product uses Title Case; follow the project's existing convention).
- Numerals for counts ("8 deployments"), a space between number and unit, consistent currency decimals in one context.
- Use the ellipsis character for menu items that open more input ("Rename…") and for in-progress states ("Saving…").
- No filler: "Seamless", "Elevate", "Unlock the power of". No invented metrics, testimonials or logos. Use `[placeholder]` for missing real content.
- Keep nouns consistent: one word per concept across the product.

## 9. Internationalization

- Format dates, times, numbers, currencies and lists with `Intl` (`Intl.DateTimeFormat`, `NumberFormat`, `RelativeTimeFormat`, `ListFormat`, `PluralRules`) and an explicit locale.
- Render user-facing times with an explicit time zone, or render them on the client, to avoid server/client mismatches (the server often runs in UTC).
- Pick the language from `Accept-Language` or user settings, never from IP location.
- Layouts survive 30–50% longer text (German, Finnish) and right-to-left scripts. Use logical properties (`margin-inline-start`, `padding-inline`, `text-align: start`) so `dir="rtl"` works.
- Wrap brand names, code and identifiers in `translate="no"` so browser translation leaves them alone.
- Pluralize properly ("1 item", "2 items") with `Intl.PluralRules` or your i18n library.

## 10. Testing accessibility

- Automated checks (axe, Lighthouse, eslint-plugin-jsx-a11y) catch about a third of problems. Run them, then test by hand.
- Keyboard-only pass of the primary task.
- Screen reader pass of the primary task (VoiceOver on macOS/iOS, NVDA on Windows, TalkBack on Android).
- 200% zoom and 320 px width.
- Dark mode, forced colors (Windows High Contrast), and reduced motion.
- Inspect the accessibility tree in Chrome DevTools to confirm names, roles and states.
