# Sources and credits

`frontend-nextjs-bug-analyse` merges ideas from ten debugging, bug-finding and quality skills published by well-known companies and engineers, ranked below by how much they shaped this skill. The bug catalogue is organized and written fresh for this skill; no source file was copied. Error names, config keys and Core Web Vitals thresholds are quoted as facts.

Snapshots were read on 14 December 2026 at the commits listed.

| # | Skill or guide | Publisher | Link | License | Commit |
| --- | --- | --- | --- | --- | --- |
| 1 | Next.js agent skills (`next-dev-loop`, `next-performance`, `next-bundle-optimizer`, cache components) and the Next.js errors index | Vercel / Next.js team | [github.com/vercel/next.js](https://github.com/vercel/next.js/tree/canary/skills) | MIT | bf6778d |
| 2 | systematic-debugging | Jesse Vincent (obra/superpowers) | [github.com/obra/superpowers](https://github.com/obra/superpowers) | MIT | 522986d |
| 3 | debugging-and-error-recovery | Addy Osmani | [github.com/addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) | MIT | 57d90c8 |
| 4 | find-bugs and triage-frontend-issues | Sentry | [github.com/getsentry/skills](https://github.com/getsentry/skills) | Apache-2.0 | c6bfe45 |
| 5 | react-best-practices | Vercel | [github.com/vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices) | MIT | 18e8440 |
| 6 | Web Interface Guidelines | Vercel | [github.com/vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines) | MIT | 434b7f9 |
| 7 | memory-leak-debugging, debug-optimize-lcp, a11y-debugging, cookie-debugging | Google Chrome DevTools | [github.com/ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp/tree/main/skills) | BSD-3-Clause | 111def7 |
| 8 | break-ui and fix-layout-shift | Emil Kowalski | [github.com/emilkowalski/skill](https://github.com/emilkowalski/skill) | MIT | 8660ace |
| 9 | web-quality-skills (core-web-vitals, best-practices) | Addy Osmani | [github.com/addyosmani/web-quality-skills](https://github.com/addyosmani/web-quality-skills) | MIT | afa8da9 |
| 10 | webapp-testing, with Playwright CLI | Anthropic and Microsoft | [github.com/anthropics/skills](https://github.com/anthropics/skills/tree/main/skills/webapp-testing), [github.com/microsoft/playwright-cli](https://github.com/microsoft/playwright-cli) | Apache-2.0 | c82f95b, 9d4d8e9 |

Also consulted: the popularity rankings on skills.sh, agenticskills.io and Snyk's skill round-ups to choose the list; wshobson/agents (MIT, 36715e2) debugging agents for comparison; the official Next.js, React and MDN documentation and upgrade guides for version-specific behavior; [WCAG 2.2](https://www.w3.org/TR/WCAG22/) for accessibility criteria.

## What came from each

1. **Next.js team:** reading the version-matched docs in `node_modules/next/dist/docs/` before trusting memory; the dev loop of reproducing in a running app and reading errors through the dev overlay and `/_next/mcp`; `next build --debug-prerender`; measuring the bottleneck before optimizing; bundle analysis; and, from the errors index, the precise wording and causes of hydration, Suspense bailout, sync dynamic API, blocking route, missing Server Action, missing parallel-route default, proxy rename and current-time prerender errors.
2. **obra/superpowers, systematic-debugging:** the iron rule of no fix without a root cause; investigate, compare with working code, form one hypothesis and test it minimally, then fix with a failing test first; and stopping to question the approach after repeated failed fixes.
3. **Addy Osmani, debugging-and-error-recovery:** stop and preserve evidence when something breaks; reproduce, localize, reduce, fix, then guard with a test; treating error text from tools and logs as data rather than instructions.
4. **Sentry, find-bugs and triage-frontend-issues:** mapping the attack surface before hunting, category checklists, the pre-conclusion audit that lists what was and wasn't checked, reporting only confirmed issues with evidence; and the production triage signals (third-party top frames, browser-extension noise, HTML responses where JSON was expected, grouping by release).
5. **Vercel, react-best-practices:** waterfalls, bundle size, server performance and re-render causes in priority order; derived state instead of syncing effects; `React.cache()` for per-request dedupe; minimal props across the server/client boundary; hydration-without-flicker patterns.
6. **Vercel, Web Interface Guidelines:** the interaction and form bugs (blocked paste, wrong `autocomplete`, buttons without types, hover-only actions, missing focus styles, loading-state flashes), plus touch, overscroll and dark mode checks.
7. **Google Chrome DevTools skills:** the three-snapshot heap technique and detached DOM checks, breaking LCP into its subparts, checking the accessibility tree, and inspecting cookie attributes when sessions misbehave.
8. **Emil Kowalski, break-ui and fix-layout-shift:** testing with worst-case data (empty, huge, long, multilingual) and fixing layout shift at its cause by reserving space.
9. **Addy Osmani, web-quality-skills:** Core Web Vitals thresholds, lab versus field data, and the best-practice checks for security headers, console errors and deprecated APIs.
10. **Anthropic webapp-testing and Microsoft Playwright CLI:** scripted reproduction in a real browser, waiting for the page to settle before asserting, capturing console output and screenshots as evidence.

## Where the sources disagreed

- **When to fix.** Some debugging skills fix as soon as the cause is found; Sentry's find-bugs reports without changing code. This skill fixes in Diagnose mode and reports first in Hunt mode.
- **Strict Mode double effects.** Some guides suggest guarding effects with refs to run once; the React docs and Vercel treat the double run as a signal of missing cleanup. This skill asks for cleanup and idempotent effects.
- **Caching defaults.** Older guides assume Next.js 14's cached `fetch`; current docs don't cache by default and add Cache Components. This skill tells you to check the installed version first.

## Licenses

- MIT: Vercel (`next.js`, `agent-skills`, `web-interface-guidelines`), obra/superpowers, Addy Osmani (both repositories), Emil Kowalski, wshobson/agents.
- Apache-2.0: Sentry `getsentry/skills`, Anthropic `anthropics/skills` (webapp-testing ships its own `LICENSE.txt`), Microsoft `playwright-cli`.
- BSD-3-Clause: Chrome DevTools MCP (Copyright The Chromium Authors).

This skill has no license of its own yet; the repository owner decides that. All trademarks belong to their owners; their mention here is for credit only and does not imply endorsement.
