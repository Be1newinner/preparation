# Testing methods

## Contents

1. Automated scanning
2. Linting source code
3. Keyboard testing
4. Screen reader testing
5. Zoom, reflow and text spacing
6. Contrast
7. Motion and media
8. What only people can judge

## 1. Automated scanning

- **axe-core** (Deque) is the engine behind most tools. Run it:
  - in Playwright with `@axe-core/playwright`:
    ```ts
    import AxeBuilder from '@axe-core/playwright';
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations.filter(v => ['serious', 'critical'].includes(v.impact!))).toEqual([]);
    ```
  - with the axe browser extension or `npx @axe-core/cli <url>` for a quick look.
- **Lighthouse** accessibility category (`npx lighthouse <url> --only-categories=accessibility`) for a page-level summary.
- **Pa11y** or **pa11y-ci** to scan a list of URLs in CI.
- Scan every state, not only the initial load: open menus, dialogs, error states, expanded sections, each step of a form. Scanners see only what's in the DOM at that moment.
- Scan in every theme (light, dark, high contrast) and at mobile and desktop widths.
- Record per issue: URL or screen, selector, rule ID, WCAG criterion, impact, count. Group repeated issues by component.

Automated results can include false positives (for example, contrast on text over gradients or images). Confirm before reporting.

## 2. Linting source code

- React and Next.js: `eslint-plugin-jsx-a11y` (recommended or strict config). Next.js's ESLint config includes some of its rules.
- Vue: `eslint-plugin-vuejs-accessibility`. Angular: `@angular-eslint/template` accessibility rules.
- React Native: `eslint-plugin-react-native-a11y`.
- Lint catches missing `alt`, click handlers on non-interactive elements, invalid ARIA, missing labels and positive `tabindex` at the source line.

## 3. Keyboard testing

Unplug the mouse (figuratively) and do every task with:

- **Tab / Shift+Tab** to move; **Enter** for links and buttons; **Space** for buttons, checkboxes; **arrow keys** inside radio groups, menus, tabs, listboxes, sliders; **Escape** to close popups and dialogs; **Home/End** in lists and sliders.

Check:

- Every interactive element is reachable and operable; nothing non-interactive is in the tab order.
- Focus is always visible and has enough contrast (3:1 against neighbours).
- Focus is never fully hidden under sticky headers, footers or banners (2.4.11). `scroll-padding-top` helps.
- Order follows the visual and logical order.
- Opening a dialog moves focus into it; Tab stays inside; Escape closes it; focus returns to the trigger.
- After client-side navigation, focus moves to the new page's heading or main region, and the title updates.
- After deleting an item, focus goes somewhere sensible (next item or the list), not to the top of the page.
- Skip link appears on first Tab and works.

## 4. Screen reader testing

Baseline pairs: **VoiceOver + Safari** (macOS, iOS), **NVDA + Chrome or Firefox** (Windows), **TalkBack + Chrome** (Android). JAWS where the audience uses it.

Check:

- Headings form an outline (navigate by headings); landmarks exist (`header`, `nav`, `main`, `footer`).
- Every control announces a name, a role and its state ("Menu, button, collapsed").
- Images: informative ones described well, decorative ones silent.
- Forms: label, required state, instructions and errors are read when the field gets focus.
- Dynamic updates (search results count, saved, errors in toasts, chat messages) are announced without moving focus.
- Tables announce row and column headers.
- Custom widgets behave as their role promises.

An agent without a screen reader can still inspect the accessibility tree: Playwright's `locator.ariaSnapshot()` (and `toMatchAriaSnapshot`), Chrome DevTools' Accessibility pane, or `getByRole` queries that must succeed. Mark findings from the tree as "needs confirmation" until heard on a real screen reader.

## 5. Zoom, reflow and text spacing

- Browser zoom to 200%: text grows, nothing overlaps or is cut off, all functions remain.
- Viewport 320 CSS px wide (or zoom 400% at 1280 px): single column, no horizontal scrolling except for content that needs two dimensions.
- Apply text spacing (bookmarklet or injected CSS):
  ```css
  * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
  p { margin-bottom: 2em !important; }
  ```
  Look for clipped text in fixed-height buttons, cards and inputs.
- Mobile: system text size at the largest setting (iOS Larger Accessibility Sizes, Android font scale 200%).

## 6. Contrast

- Text: 4.5:1, large text 3:1. UI parts and focus indicators: 3:1.
- Measure real rendered colors including opacity and overlays; check hover, focus, visited, selected and error states, and dark mode.
- Text over images or gradients: test the worst spot or add a scrim.
- Tools: browser DevTools color picker contrast readout, axe, the WebAIM contrast checker, Figma plugins at design time.

## 7. Motion and media

- With `prefers-reduced-motion: reduce` on, large movements, parallax and auto-playing animations stop or become fades.
- Nothing flashes more than three times per second.
- Auto-playing video or audio can be paused; carousels have pause controls.
- Video has captions; important visuals are described; transcripts exist for audio.

## 8. What only people can judge

Mark these as "human judgment required" when you can't settle them: whether alt text conveys the right information, whether headings and labels are clear, whether error messages help, whether the reading order makes sense, whether captions are accurate, and the overall experience for people who use assistive technology every day. Recommend testing with disabled users for important flows.
