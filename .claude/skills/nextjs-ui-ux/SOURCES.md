# Sources and credits

`nextjs-ui-ux` merges ideas from ten UI/UX skills and guides published by well-known companies and engineers, ranked below by how much they shaped this skill for Next.js work. All text in this skill is written fresh; no source file was copied. A few short technical values (Core Web Vitals thresholds, animation durations, the easing curve, hit-target sizes) are facts or adapted from MIT-licensed sources with credit.

Snapshots were read on 14 December 2026 at the commits listed.

| # | Skill or guide | Publisher | Link | License | Commit |
| --- | --- | --- | --- | --- | --- |
| 1 | Web Interface Guidelines and the `web-design-guidelines` skill | Vercel | [github.com/vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines) | MIT | 434b7f9 |
| 2 | frontend-design | Anthropic | [github.com/anthropics/skills](https://github.com/anthropics/skills/tree/main/skills/frontend-design) | Apache-2.0 | c82f95b |
| 3 | react-best-practices | Vercel | [github.com/vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices) | MIT | 18e8440 |
| 4 | Next.js agent skills (`next-performance`, `next-dev-loop`, cache components) and the error and docs index | Vercel / Next.js team | [github.com/vercel/next.js/tree/canary/skills](https://github.com/vercel/next.js/tree/canary/skills) | MIT | bf6778d |
| 5 | shadcn | shadcn/ui | [github.com/shadcn-ui/ui](https://github.com/shadcn-ui/ui/tree/main/skills/shadcn) | MIT | c666d3c |
| 6 | composition-patterns and react-view-transitions | Vercel | [github.com/vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/main/skills/composition-patterns) | MIT | 18e8440 |
| 7 | emil-design-eng, review-animations, break-ui, fix-layout-shift | Emil Kowalski | [github.com/emilkowalski/skill](https://github.com/emilkowalski/skill) | MIT | 8660ace |
| 8 | web-quality-skills (accessibility, core-web-vitals, performance, best-practices) | Addy Osmani | [github.com/addyosmani/web-quality-skills](https://github.com/addyosmani/web-quality-skills) | MIT | afa8da9 |
| 9 | frontend-ui-engineering and accessibility-engineering | Addy Osmani | [github.com/addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) | MIT | 57d90c8 |
| 10 | a11y-debugging and debug-optimize-lcp | Google Chrome DevTools | [github.com/ChromeDevTools/chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp/tree/main/skills) | BSD-3-Clause | 111def7 |

Also consulted: Google Labs' Stitch `design-md` skill ([github.com/google-labs-code/stitch-skills](https://github.com/google-labs-code/stitch-skills), Apache-2.0, 953d8f8) for the DESIGN.md outline, and the popularity rankings on skills.sh, agenticskills.io and Snyk's "Top Claude Skills for UI/UX Engineers" to choose the list. Accessibility foundations: [WCAG 2.2](https://www.w3.org/TR/WCAG22/) and the [WAI-ARIA Authoring Practices](https://www.w3.org/WAI/ARIA/apg/patterns/).

Considered but not merged: nextlevelbuilder's UI/UX Pro Max (MIT; a large searchable style database that fits better as its own tool), and OpenAI's Figma skills (no license file at the root of `openai/skills`).

## What came from each

1. **Vercel, Web Interface Guidelines:** most of the interaction, focus, form, content and performance rules: links are links, hydration-safe inputs, never block paste, don't pre-disable submit, loading states with show-delay and minimum time, URL as state, optimistic updates, ellipsis conventions, `overscroll-behavior`, `touch-action`, tooltip timing, nested radii, layered shadows, `color-scheme` and `theme-color`, tabular numbers, non-breaking spaces, `translate="no"`, Windows `<select>` colors, and the terse `file:line` review format.
2. **Anthropic, frontend-design:** grounding the design in subject, audience and primary job; the compact design plan reviewed against the brief before coding; the catalogue of default looks generated design falls into; structure as information (numbers only for sequences); one orchestrated moment over scattered motion; spending boldness in one place; "remove one accessory"; and the writing guidance (actions keep their names, errors give direction, empty states invite action).
3. **Vercel, react-best-practices:** the priority order for performance (waterfalls, then bundle size, then server, then client re-renders), barrel imports, `next/dynamic`, deferring third parties, `React.cache()`, minimal props across the server/client boundary, `after()`, derived state over effects, no inline component definitions, and hydration-without-flicker patterns.
4. **Next.js team, agent skills and error docs:** reading the version-matched bundled docs first, diagnosing performance by measured bottleneck rather than guesses, verifying in a running app, Suspense around `useSearchParams` and request data, Cache Components and streaming, Server Action security, and the image and font configuration rules.
5. **shadcn/ui, shadcn:** use existing components first, compose rather than reinvent, variants before custom styles, `className` for layout only, semantic color utilities, `gap` over `space-*`, `cn()`, full composition of Card/Select/Tabs, titles on every overlay, purpose-built components (Alert, Skeleton, Separator, Badge, Empty), reading `components.json`, and never overwriting customized components without approval.
6. **Vercel, composition-patterns and react-view-transitions:** no boolean-prop pile-ups, explicit variant components, compound components with shared context, lifting state into providers, `children` over render props, React 19's `ref` as a prop, and when and how to use view transitions.
7. **Emil Kowalski:** the frequency gate for animation, naming the purpose of motion, ease-out for entering UI and never ease-in, the duration table, never animating from `scale(0)`, origin-aware popovers, instant tooltips after the first, `@starting-style`, CSS transitions for interruptible UI, springs for gestures, worst-case data testing, and fixing layout shift at the cause.
8. **Addy Osmani, web-quality-skills:** Core Web Vitals thresholds and the evidence-led audit (lab explains, field decides; don't claim a failing metric without runtime evidence), LCP prioritization, CLS prevention, INP and long tasks, and best-practice checks.
9. **Addy Osmani, frontend-ui-engineering and accessibility-engineering:** the table of AI-aesthetic defaults, choosing the simplest state location (local, lifted, context, URL, server cache, global store), separating data from presentation, the four states, keyboard and ARIA patterns, and verifying with the project's own tools.
10. **Google Chrome DevTools, a11y-debugging and debug-optimize-lcp:** checking the accessibility tree, heading order and DOM order against visual order, and breaking LCP into its four subparts to find the dominant one.

## Where the sources disagreed

- **Button and heading case.** Vercel's guidelines use Title Case (as a Vercel brand choice); Anthropic and most product style guides use sentence case. This skill defaults to sentence case and follows the project's existing convention.
- **Contrast model.** Vercel prefers APCA; WCAG 2 ratios remain the legal baseline. This skill asks for WCAG 2 AA and mentions APCA as a perceptual check.
- **How much motion.** Some popular skills add entrance animations and micro-motion everywhere; Anthropic and Emil Kowalski gate motion by frequency. The frequency gate wins.
- **Shadows.** Vercel recommends layered shadows; Addy Osmani warns against shadow-heavy design. This skill allows two or three deliberate elevation levels with layered shadows and no shadow on everything.
- **Fonts.** Anthropic pushes for distinctive, deliberate typefaces; product UI often benefits from the system stack. This skill asks for a deliberate choice for the subject, loaded with `next/font`.

## Version 2.0.0 (15 December 2026)

Version 1 produced a real landing page (for an anonymous listening app) that followed every rule and still looked like a template: lavender wash, indigo accent, a glowing orb in place of the product, a grid of icon tiles, equal-weight sections, an imitation store button and a placeholder left in the footer. Version 2 is a rewrite of the workflow around that post-mortem. What changed and where the ideas came from:

| Idea | Where it came from |
| --- | --- |
| Gather references before designing; show the model something good first | Common practice in design studios; also the theme of short Instagram reels by cindiezhu and yashtalks.ai that the repository owner shared (captions read, 15 December 2026) |
| Three directions, reject the safest, commit to one and write a design plan | Anthropic frontend-design (c82f95b, re-checked 15 December 2026), extended here |
| A named "landing-page stack" anti-pattern and a section plan where every section has its own form | Post-mortem of the v1 page; galleries such as Awwwards, Godly, Siteinspire, Land-book, Mobbin and Page Flows are named as places to find references |
| Separate designer, animator and animation-library roles, and a dedicated landing-page skill | Reels by joanna.stoffregen, yashtalks.ai and janm_ux; Nick Saraev's reel on a skill of collected website designs (none of their skill files were available to read, so nothing was taken from them beyond the idea) |
| Visual review loop with screenshots at 375 and 1440 px, scored with a rubric, at least two rounds | Post-mortem of v1, where the review step was optional; the rubric's tests (template, swap, squint, five-second) are long-standing design critique techniques |
| Ship gate for placeholders and fake controls | Post-mortem of v1 |
| Official store badges only | Google Play badge guidelines on Google's partner marketing hub (read 15 December 2026); badge artwork and links from [Google Play brand and marketing resources](https://play.google.com/console/about/brand-and-marketing/) |
| CSS scroll-driven animations as the first tool for landing-page motion, wrapped in a reduced-motion query | [WebKit, "A guide to Scroll-driven Animations with just CSS"](https://www.webkit.org/blog/17101/a-guide-to-scroll-driven-animations-with-just-css/) (June 2025); support in Firefox 159 reported by InfoQ (December 2026) |
| GSAP and its formerly paid plugins as free options for pinning and text splitting | Webflow's announcement that GSAP is free for all uses (April 2025) |

All of this is written in this skill's own words.

## Version 2.1.0 (15 December 2026)

A site rebuilt with the previous version still had too few sections and almost no images beyond the hero. This version adds a research step (study six to eight comparable pages or apps, list their sections or screens and visuals, and derive the plan from them, with a minimum depth for marketing pages) and a visual-asset step (a visual for every section or key screen, asked for, made or licensed, with an honest account of what Claude cannot make). The screenshot review now fails sparse or text-only pages. The section library and category starting points are general practice written in this skill's own words. Asset sources named in `references/visual-assets.md` (Unsplash, Pexels, Openverse, unDraw, Open Peeps, Lucide, Phosphor, Tabler, Heroicons, Material Symbols, Poly Pizza, Sketchfab, three.js, React Three Fiber) are pointers only; the skill tells the model to read each licence at the time of use.

## Licenses

- MIT: Vercel (`web-interface-guidelines`, `agent-skills`, `next.js`), shadcn/ui, Emil Kowalski, Addy Osmani (both repositories).
- Apache-2.0: Anthropic `anthropics/skills` (frontend-design ships its own `LICENSE.txt`), Google Labs `stitch-skills`.
- BSD-3-Clause: Chrome DevTools MCP (Copyright The Chromium Authors).

This skill has no license of its own yet; the repository owner decides that. All trademarks belong to their owners; their mention here is for credit only and does not imply endorsement.
