# Accessibility, states and content

A screen is not beautiful if a third of its users cannot read it, reach its buttons, or understand its words. These are part of the design, not a later pass.

## Contents

1. Accessibility basics in React Native
2. Text size and Dynamic Type
3. Contrast and color
4. Touch targets and input alternatives
5. The four screen states
6. Forms
7. Writing for the interface
8. Content resilience
9. Internationalization

## 1. Accessibility basics in React Native

- Every interactive element exposes a role: `accessibilityRole="button" | "link" | "switch" | "checkbox" | "tab" | "header" | "image" | "search" | "adjustable"`.
- State goes in `accessibilityState`: `{ disabled, selected, checked, busy, expanded }`.
- Icon-only controls get an `accessibilityLabel` that says what they do ("Delete photo", not "Trash icon"). Add `accessibilityHint` only when the result is not obvious.
- Group a row's pieces into one element (`accessible` on the container with a combined label) so a screen reader reads "Groceries, minus 420 rupees, yesterday" once, not three separate fragments.
- Hide decorative images and icons from assistive tech (`accessible={false}`, `importantForAccessibility="no"`, or `accessibilityElementsHidden`).
- Mark section titles with `accessibilityRole="header"` so screen-reader users can jump between them.
- Announce async results (saved, failed, new message) with `AccessibilityInfo.announceForAccessibility`, or a live region on Android.
- Custom adjustable controls (sliders, steppers) support `accessibilityActions` with `increment` / `decrement`.
- Focus order follows reading order. After opening a sheet or modal, focus moves into it; after closing, it returns to the trigger.
- Test with VoiceOver and TalkBack on a device at least once per feature.

## 2. Text size and Dynamic Type

- `allowFontScaling` stays on. Never disable it app-wide.
- Design rows and buttons to grow: padding and `minHeight`, never fixed heights around text.
- At the largest sizes, let labels wrap and horizontal layouts stack vertically. Use `maxFontSizeMultiplier` only for tightly constrained chrome (a tab label), never for body content.
- Check every new screen at the largest accessibility text size. Required actions must remain reachable.

## 3. Contrast and color

- Body text 4.5:1 against its background; large text (about 20 pt+ regular or 17 pt+ bold), essential icons and control outlines 3:1. Check light and dark mode.
- Never use color alone to carry meaning. Pair it with an icon, text or shape (an error icon plus red text, a "Selected" checkmark plus tint).
- Semantic platform colors already respond to the "Increase Contrast" setting; hardcoded hex values do not.
- Disabled states can be lower contrast but must still be legible and clearly look disabled.

## 4. Touch targets and input alternatives

- Minimum 44 × 44 pt on iOS, 48 × 48 dp on Android, with at least 8 pt between adjacent targets.
- Every swipe, drag, long-press or pinch action also has a visible tap path (a button, menu or edit mode).
- Support hardware keyboards and switch control where the platform does: visible focus, logical order, and Return submits forms.

## 5. The four screen states

Every screen that loads data designs four states, not one:

| State | Do | Avoid |
| --- | --- | --- |
| Loading (first load) | Skeletons that match the real layout for slow loads with a known shape; a small inline indicator for fast ones | A full-screen spinner between every state; flashing "No items yet" before the first load finishes |
| Error | Say what failed and offer the fix (Retry, Check connection, Sign in again), in the interface's voice; keep any stale content visible | Vague "Something went wrong"; an alert that blocks the screen; apologizing |
| Empty | Explain what will appear here and offer the action that creates it ("Add your first account") | A bare "No data" line; decorative emoji |
| Content | The real thing, with refresh (`RefreshControl`) and pagination | Replacing content with a spinner on refresh |

Also design for: offline, partial data, very slow networks, and permissions denied (camera, location, notifications), each with a clear next step.

## 6. Forms

- Labels above inputs, always visible. A placeholder is an example ("name@example.com"), not the label.
- Correct `keyboardType`, `textContentType`, `autoComplete`, `secureTextEntry`, `returnKeyType`. Turn off autocorrect and auto-capitalization for emails, codes and usernames.
- Validate on blur or submit, not on every keystroke. Errors appear inline below the field, say how to fix it, and are announced to screen readers. Focus the first error on submit.
- Never block paste. Support password managers and one-time-code autofill.
- The primary action stays reachable above the keyboard.
- Async submit: the button shows progress in place and becomes busy; the form stays open until the save succeeds; on failure, the draft is kept and the error explains what to do.
- Warn before discarding unsaved changes when the user swipes back or closes a sheet.
- Destructive actions confirm (uncommon, irreversible) or offer undo (routine, reversible).

## 7. Writing for the interface

Words are design material. Every string has one job: help the person understand and act.

For voice and tone, full microcopy patterns (permissions, notifications, paywalls), and removing AI-writing tells from copy, use the companion skill [`react-native-humanizer-ui-ux`](../../react-native-humanizer-ui-ux/SKILL.md).

- Write from the user's side, in plain words. People manage "notifications", not "webhook config".
- Use active voice and specific verbs. A button says exactly what happens: "Save changes", "Send invoice", "Delete 3 photos", not "Submit", "OK" or "Continue".
- Keep the same verb through a flow: "Publish" → "Publishing…" → "Published".
- Use sentence case for most UI text on iOS and Android, unless the brand style says otherwise. Be consistent either way.
- Use numerals for counts ("8 files"), real ellipses for progress ("Saving…"), and proper typographic quotes.
- Errors explain what happened and how to fix it. They never blame the user and never apologize at length.
- An empty screen is an invitation to act, not a mood.
- Keep tone matched to the product and audience: plain verbs, no filler, no marketing words ("Elevate", "Seamless", "Unleash", "Next-gen") inside the product.
- Never invent data, statistics, testimonials or names to fill space. Use clear placeholders (`[price]`, `[name]`) or realistic content from the brief.

## 8. Content resilience

Design with real and extreme content:

- Long names, long titles and long translations: wrap or truncate with `numberOfLines`, and make sure flex children can shrink (`flexShrink: 1`, `minWidth: 0`).
- Missing images: a placeholder (`expo-image` `placeholder`, blurhash or a neutral fill), never a broken frame.
- Zero, one and thousands of items.
- Huge numbers: compact formatting ("1.4M").
- Right-to-left layouts when the app supports RTL languages: use `start` / `end` instead of `left` / `right`, and flip directional icons.

## 9. Internationalization

- Format dates, times, numbers and currency with `Intl.DateTimeFormat` and `Intl.NumberFormat` (hoist formatters out of render), never with hand-written patterns.
- Leave room for text expansion (German and Finnish run 30-40% longer than English).
- Use the device locale, not the user's IP, to pick a language.
