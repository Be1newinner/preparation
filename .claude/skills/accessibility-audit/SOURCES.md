# Sources and credits

`accessibility-audit` merges ideas from the accessibility skills and standards below, ranked by how much they shaped it. All text here is written fresh; no source file was copied.

Sources were read on 14 December 2026 from their published pages and registry listings. Where a commit was not visible, the column says n/a.

| # | Source | Publisher | Link | License | Commit |
| --- | --- | --- | --- | --- | --- |
| 1 | WCAG 2.2 and WCAG-EM 2.0 (evaluation methodology, July 2026 Note) | W3C Web Accessibility Initiative | [w3.org/WAI/test-evaluate/conformance/wcag-em](https://www.w3.org/WAI/test-evaluate/conformance/wcag-em) | W3C Document License; ideas only | n/a |
| 2 | accessibility-scan, accessibility-inspect, accessibility-audit, accessibility-fix, accessibility-diff | AccessLint | [github.com/AccessLint/skills](https://github.com/AccessLint/skills) | MIT | n/a |
| 3 | ARIA Authoring Practices Guide (patterns for dialogs, tabs, combobox, menus) | W3C WAI | [w3.org/WAI/ARIA/apg](https://www.w3.org/WAI/ARIA/apg/) | W3C Software and Document License; ideas only | n/a |
| 4 | wcag-audit-patterns | Seth Hobson (wshobson/agents) | [tessl.io listing](https://tessl.io/registry/skills/github/wshobson/agents/wcag-audit-patterns/review) | MIT | n/a |
| 5 | frontend-ui-engineering (WCAG AA in components), browser-testing-with-devtools | Addy Osmani | [github.com/addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) | MIT | n/a |
| 6 | axe-core rules and `@axe-core/playwright` | Deque Systems | [github.com/dequelabs/axe-core](https://github.com/dequelabs/axe-core) | MPL-2.0; ideas only | n/a |
| 7 | Web Interface Guidelines (accessibility sections) | Vercel | [vercel.com/design/guidelines](https://vercel.com/design/guidelines) | Ideas only | n/a |
| 8 | Accessibility testing with Playwright; aria snapshots | Microsoft Playwright | [playwright.dev](https://playwright.dev/docs/accessibility-testing) | Apache-2.0 (docs) | n/a |
| 9 | Checklist and myths | The A11Y Project | [a11yproject.com](https://www.a11yproject.com/checklist/) | Ideas only | n/a |
| 10 | Accessibility guides: React Native docs, Apple Human Interface Guidelines, Android and Material accessibility | Meta (React Native), Apple, Google | [reactnative.dev/docs/accessibility](https://reactnative.dev/docs/accessibility) | CC BY 4.0 (React Native docs); others ideas only | n/a |

## What came from each

1. **W3C:** the 55 level A and AA success criteria of WCAG 2.2, what's new in 2.2 and the removal of 4.1.1; WCAG-EM's five steps, structured plus random sampling (about 10%), complete processes, and not claiming conformance from a sample alone.
2. **AccessLint:** the split between scanning (what an engine can decide) and inspecting (keyboard, focus, names, reflow, motion, forms, target size); grading each finding by severity and by evidence basis (verified, confirm with a human, human required); a diff mode that reports only what a change introduced.
3. **ARIA Authoring Practices Guide:** keyboard behaviour and roles for dialogs, tabs, menus, comboboxes, disclosure; the rule to prefer native HTML.
4. **wshobson/agents:** organizing by POUR principles and impact; the warning that automation finds only part of the issues.
5. **Addy Osmani:** accessibility built into components and design systems; using DevTools and the accessibility tree to verify.
6. **Deque axe-core:** the scanning engine, tag sets per WCAG version, and failing CI on serious and critical impact.
7. **Vercel Web Interface Guidelines:** practical rules for focus-visible, hit targets, honouring reduced motion and never disabling zoom.
8. **Playwright:** running axe inside end-to-end tests and asserting on the accessibility tree.
9. **The A11Y Project:** a plain checklist and the point that overlays don't fix accessibility.
10. **React Native, Apple, Google:** accessibility props, grouping, touch target sizes (44 pt and 48 dp), dynamic type and reduced motion APIs, VoiceOver and TalkBack testing.

## Where the sources disagreed

- **How much automation finds.** Estimates range from about 30% to over 50% of issues. This skill avoids a number in the workflow and requires manual checks either way.
- **Disabled buttons.** Some guides use the native `disabled` attribute; others keep buttons focusable with `aria-disabled` so users learn why. This skill prefers `aria-disabled` with an explanation for important actions.
- **Target size.** WCAG AA says 24 px; Apple says 44 pt; Material says 48 dp. This skill requires 24 as the floor and recommends the platform sizes.
