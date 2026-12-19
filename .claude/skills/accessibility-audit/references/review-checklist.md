# Accessibility review checklist and CI guards

Use for a pull request review or a quick component review. Report as `file:line - problem (criterion) -> fix`, most severe first.

## Pull request review

### Structure and semantics
- [ ] Interactive elements are native (`button`, `a href`, inputs) or follow an APG pattern with full keyboard support.
- [ ] Every interactive element has an accessible name that includes its visible label.
- [ ] Headings are real headings in a sensible order; new pages have one `h1` and a unique title.
- [ ] Icons and images: informative ones have alt text; decorative ones are hidden.
- [ ] Toggles, disclosures, tabs and selected items expose state (`aria-expanded`, `aria-pressed`, `aria-selected`, `accessibilityState`).

### Keyboard and focus
- [ ] New UI works with keyboard alone; no traps.
- [ ] Focus is visible, at least 3:1, and not hidden under sticky elements.
- [ ] Dialogs and drawers move focus in, keep it inside, close with Escape and return focus.
- [ ] Route changes and deletions put focus somewhere sensible.

### Forms
- [ ] Visible labels, linked programmatically; `autocomplete` on personal fields.
- [ ] Errors in text, linked with `aria-describedby`, announced, with focus moved on submit.
- [ ] Sign-in allows paste and password managers.

### Visual
- [ ] Text 4.5:1 (large 3:1), UI parts 3:1, in light and dark themes.
- [ ] Nothing relies on color alone.
- [ ] Works at 200% zoom and 320 px width; no fixed heights that clip text.
- [ ] Targets at least 24 px (44 pt / 48 dp on mobile).
- [ ] Animations respect reduced motion; no flashing.

### Dynamic content
- [ ] Status messages, toasts and result counts are announced via live regions or announcements.
- [ ] Loading states are announced and don't steal focus.

### Mobile
- [ ] Touchables have role and label; rows grouped into single focus stops.
- [ ] Font scaling not disabled; layout grows at the largest text sizes.

## CI guards

1. **Lint:** `eslint-plugin-jsx-a11y` (web) or `eslint-plugin-react-native-a11y` (mobile) in the lint step, as errors.
2. **Component tests:** query by role and name; a missing name fails the test.
3. **End-to-end:** an axe scan on key pages and states, failing on serious and critical violations:
   ```ts
   test('checkout has no serious a11y violations', async ({ page }) => {
     await page.goto('/checkout');
     const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
     expect(violations.filter(v => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
   });
   ```
4. **Pages list scan:** `pa11y-ci` over the sitemap on a schedule.
5. **Design tokens:** a unit test that checks every text/background token pair meets its contrast ratio.
6. **Baseline diff:** for legacy apps with many issues, store a baseline and fail only on new violations, while burning down the backlog.

## Grep checks

```bash
# click handlers on non-interactive elements
rg -n "<(div|span|li|img)[^>]*onClick" -g '*.tsx' -g '*.jsx'
# removed focus outlines
rg -n "outline:\s*(none|0)" -g '*.css' -g '*.scss' -g '*.tsx'
# positive tabindex
rg -n "tabIndex=\{?[1-9]|tabindex=\"[1-9]" -g '*.tsx' -g '*.jsx' -g '*.html'
# zoom disabled
rg -n "user-scalable=no|maximum-scale=1" -g '*.html' -g '*.tsx' -g '*.ts'
# images without alt
rg -n "<img(?![^>]*\balt=)" --pcre2 -g '*.tsx' -g '*.jsx' -g '*.html'
# aria-hidden on things that may be focusable
rg -n "aria-hidden=\{?\"?true[^>]*(href|onClick|tabIndex)" -g '*.tsx' -g '*.jsx'
```
