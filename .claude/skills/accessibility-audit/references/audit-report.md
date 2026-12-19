# Audit process and report

Based on the five steps of W3C's WCAG-EM 2.0 (2026), adapted for engineering teams.

## Contents

1. Define the scope
2. Explore the product
3. Select a sample
4. Evaluate
5. Report
6. Report template

## 1. Define the scope

- What is in scope: the domain or app, subdomains, logged-in areas, third-party parts (payments, chat), languages, platforms.
- Conformance target: WCAG 2.2 AA by default.
- Accessibility support baseline: which browsers, devices and assistive technologies you test with.
- Extra requirements, if any: internal standards, a specific law, AAA criteria the client wants.

## 2. Explore the product

List:

- common views and templates (home, listing, detail, form, account, error pages);
- essential functionality (search, sign in, checkout, upload, contact);
- the kinds of content (video, charts, maps, documents, live updates);
- technologies relied on (framework, component libraries, third-party widgets).

## 3. Select a sample

- **Structured sample:** at least one of each common view, each kind of content, and every page of each complete process (start point, default path and important branches such as error paths).
- **Random sample:** add about 10% more pages chosen at random from the rest, to check that the structured sample is representative. If the random pages reveal new kinds of problems, add more structured samples.
- For a small app or a single flow, skip sampling and test everything.
- For a PR, the sample is every screen and state the PR changes.

## 4. Evaluate

For each sample: automated scan, then manual inspection (`testing-methods.md`), walking each criterion in `wcag-22-checklist.md`. Evaluate complete processes end to end, including errors and confirmation. Record per criterion: pass, fail, not present (not applicable), or not tested. Under WCAG, a process conforms only if every page in it conforms.

## 5. Report

- Lead with a summary a manager can act on: overall state, the few problems that block tasks, what to fix first.
- Then per-criterion results, then findings grouped by component (a single fix in a shared component often closes dozens of findings).
- Each finding has: ID, title, severity, criterion, evidence basis (verified / needs confirmation / human judgment required), where (URL or screen and selector or file:line), what users experience, how to reproduce, the fix, and the effort if known.
- Say clearly what was not tested and what needs testing with disabled users.
- Don't state "compliant" or give a score without a full evaluation; use "issues found in the sample" language.

## 6. Report template

```
# Accessibility audit: <product>, <date>

## Summary
Target: WCAG 2.2 AA.  Scope: <...>.  Sample: <n> pages/screens, <n> complete processes.
Baseline: <browsers + assistive tech>.
Result: <n> critical, <n> serious, <n> moderate, <n> minor findings.
Fix first: <the 3-5 changes with most user impact>

## Results by criterion
| Criterion | Result | Findings |
| 1.1.1 Non-text Content | Fail | A11Y-003, A11Y-017 |
| 1.4.3 Contrast (Minimum) | Pass | |
| ... |

## Findings
### A11Y-001 Checkout "Pay" button has no accessible name (Critical, verified)
- Criterion: 4.1.2 Name, Role, Value; 2.5.3 Label in Name
- Where: /checkout, `button.pay-btn`, src/components/PayButton.tsx:18
- Users experience: screen reader announces "button"; voice control users can't say "Pay"
- Reproduce: Tab to the button with VoiceOver on
- Fix: render the visible text inside the button, or add aria-label="Pay $42.00"
- Affects: every page using PayButton

## Not tested / needs human testing
- ...

## Regression guards added
- axe check in e2e for /checkout, eslint-plugin-jsx-a11y strict
```
