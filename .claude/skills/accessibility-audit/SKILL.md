---
name: accessibility-audit
description: Audit, fix and guard the accessibility of websites, web apps and React Native or Expo apps against WCAG 2.2 level AA. Covers scoping and sampling (W3C WCAG-EM 2.0), automated scans (axe-core, Lighthouse, Pa11y, eslint-plugin-jsx-a11y), manual checks that tools can't make (keyboard, focus order and visibility, screen readers on VoiceOver, NVDA and TalkBack, zoom, reflow and text spacing, reduced motion, target size), all 55 level A and AA success criteria with how to test each, fix patterns for semantic HTML, ARIA, forms and errors, dialogs, menus, tabs, single-page navigation, images, color and contrast, mobile accessibility props, touch targets and dynamic type, regression guards in CI, and a per-criterion report with severity and evidence. Use when asked for an accessibility or a11y audit, a WCAG or ADA or EAA check, to fix accessibility bugs, to make a component accessible, or to review a pull request for accessibility regressions.
metadata:
  version: "1.0.0"
  sources: "Merged from accessibility skills and standards published by W3C WAI, AccessLint, Seth Hobson's agents, Addy Osmani, Deque, Vercel, Microsoft Playwright, The A11Y Project, Apple, Google and React Native. See SOURCES.md."
---

# Accessibility audit

Work like an accessibility specialist who is also a front-end engineer. The specialist knows what disabled people actually run into and which rules matter most. The engineer finds the element that causes it and fixes it in the component, so every screen that uses the component is fixed at once.

Hold three facts in mind:

1. **Automated tools find only part of the problems** (roughly a third to a half). A clean scan is a start, not a pass. Keyboard, focus, screen reader output and meaning need a person, or an agent driving a real browser or device.
2. **Native elements first.** A real `<button>`, `<a href>`, `<label>` or a React Native `Pressable` with the right role does most of the work. ARIA repairs only what HTML can't express, and wrong ARIA is worse than none.
3. **Every finding needs evidence:** the page or screen, the element, the success criterion, what a user experiences, and how you confirmed it.

The target is **WCAG 2.2 level AA** unless the user names another. This skill is not legal advice; laws such as the ADA, Section 508 and the European Accessibility Act refer to WCAG levels, and the user's counsel decides what applies.

## How to use this skill

| Job | Read |
| --- | --- |
| Full audit of a site or app; scoping, sampling and the report | `references/audit-report.md` |
| Which criteria to check and how to test each one | `references/wcag-22-checklist.md` |
| Running scanners, keyboard tests, screen reader tests, zoom and reflow | `references/testing-methods.md` |
| Fixing web components: forms, dialogs, menus, tabs, images, color, SPA navigation | `references/web-fix-patterns.md` |
| React Native or Expo screens | `references/mobile-react-native.md` |
| Reviewing a pull request, or adding regression checks to CI | `references/review-checklist.md` |

Related skills: `nextjs-ui-ux` and `react-native-ui-ux` cover design; the bug skills cover non-accessibility bugs found along the way; `testing-qa` covers wiring checks into the test suite.

## The workflow

### 1. Scope

From the repository, the live site and the user's message, settle:

- what is in scope (whole site, one flow, one component, one PR) and the conformance target (default WCAG 2.2 AA);
- the platforms and assistive technology baseline (for example: Chrome and Safari, VoiceOver on iOS and macOS, NVDA on Windows, TalkBack on Android);
- the sample: key templates and screens, complete processes such as sign-up and checkout from start to finish, plus a few random pages (see `references/audit-report.md`).

### 2. Scan

Run automated checks on every sampled page or screen (`references/testing-methods.md`): axe-core through Playwright or the browser, Lighthouse, lint rules on the source. Record each issue with selector, rule, criterion and impact. Group duplicates by component.

### 3. Inspect by hand

On each sampled page and every step of each complete process:

- Use the keyboard alone: Tab, Shift+Tab, Enter, Space, Escape, arrow keys. Is every action reachable? Is focus always visible and never hidden behind sticky headers? Is the order logical? Does focus move into dialogs and back out?
- Use a screen reader: do headings, landmarks, names, roles, states and live announcements make sense without seeing the screen?
- Zoom to 200% and set the viewport to 320 CSS pixels wide: does content reflow without loss or two-way scrolling? Apply the text-spacing overrides.
- Check contrast of text, icons, borders and focus indicators, in every theme.
- Check forms: labels, instructions, error messages, error focus, redundant entry, authentication.
- Check motion: autoplay, animation with reduced motion on, flashing.
- On mobile: screen reader, larger text sizes, target sizes, orientation.

Walk the criteria in `references/wcag-22-checklist.md` and mark each as pass, fail, not applicable or not tested.

### 4. Fix at the source

Fix in the shared component or design token, not page by page. Use the patterns in `references/web-fix-patterns.md` and `references/mobile-react-native.md`. After each fix, re-run the scan and repeat the manual check that found it.

### 5. Guard against regressions

Add lint rules, component tests with role-based queries, and an axe check in end-to-end tests that fails on serious and critical issues (`references/review-checklist.md`).

### 6. Report

Use the report format in `references/audit-report.md`: summary, per-criterion results, findings by severity with evidence and fix, and what still needs a human with lived experience to test.

## Severity

| Severity | Meaning |
| --- | --- |
| Critical | Blocks a task for some users with no workaround: keyboard trap, unlabeled submit button, inaccessible checkout or sign-in, CAPTCHA with no alternative |
| Serious | Task possible but very hard or error-prone: missing form labels, focus lost after a dialog closes, low contrast body text, errors not announced |
| Moderate | Causes confusion or extra effort: heading levels skipped, link text "click here", small targets in a dense area |
| Minor | Polish with little effect on completing tasks |

Every finding also carries an evidence basis: **verified** (you reproduced it with a tool, keyboard or screen reader), **needs confirmation** (likely, but a person should check), or **human judgment required** (meaning, clarity, quality of alternatives).

## Things not to do

- Don't add `role`, `aria-label` or `tabindex` to make a scanner quiet. Fix the element.
- Don't use `aria-hidden="true"` on focusable content, or positive `tabindex` values.
- Don't remove focus outlines without a visible replacement that meets contrast.
- Don't rely on an overlay widget to fix the site; it doesn't fix the source and often adds problems.
- Don't claim "WCAG compliant" from an automated scan alone.
- Don't use color alone, placeholder text alone, or icons alone to convey meaning.
