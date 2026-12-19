# Sources and credits

`react-native-ui-ux` merges ideas from ten UI/UX skills published by well-known companies, ranked below by how much they shaped this skill for React Native work. All text in this skill is written fresh; no source file was copied. Specific values (spring configs, easing curves, durations, the 4-point scale) and the list of named anti-patterns are adapted from the MIT-licensed Expo skills with credit.

Snapshots were read on 14 December 2026 at the commits listed.

| # | Skill | Publisher | Link | License | Commit |
| --- | --- | --- | --- | --- | --- |
| 1 | expo-native-ui | Expo | [github.com/expo/skills](https://github.com/expo/skills/tree/main/plugins/expo/skills/expo-native-ui) | MIT | 6ec5639 |
| 2 | expo-design-system | Expo | [github.com/expo/skills](https://github.com/expo/skills/tree/main/plugins/expo/skills/expo-design-system) | MIT | 6ec5639 |
| 3 | frontend-design | Anthropic | [github.com/anthropics/skills](https://github.com/anthropics/skills/tree/main/skills/frontend-design) | Apache-2.0 | c82f95b |
| 4 | expo-animation (with Emil Kowalski) | Expo | [github.com/expo/skills](https://github.com/expo/skills/tree/main/plugins/expo/skills/expo-animation) | MIT | 6ec5639 |
| 5 | Web Interface Guidelines / web-design-guidelines | Vercel | [github.com/vercel-labs/web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines) | MIT | 434b7f9 |
| 6 | react-native-skills | Vercel | [github.com/vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-native-skills) | MIT | 18e8440 |
| 7 | react-native-best-practices | Callstack | [github.com/callstackincubator/agent-skills](https://github.com/callstackincubator/agent-skills/tree/main/skills/react-native-best-practices) | MIT | 59e9d17 |
| 8 | react-native-best-practices (animations, gestures) | Software Mansion | [github.com/software-mansion-labs/skills](https://github.com/software-mansion-labs/skills/tree/main/skills/react-native-best-practices) | MIT | c8b363d |
| 9 | taste-design and design-md (Stitch) | Google Labs | [github.com/google-labs-code/stitch-skills](https://github.com/google-labs-code/stitch-skills) | Apache-2.0 | 953d8f8 |
| 10 | figma-design-to-code | Figma | [github.com/figma/mcp-server-guide](https://github.com/figma/mcp-server-guide/tree/main/skills/figma-design-to-code) | No license file found; ideas only, summarized in our own words | 68e6bc0 |

Platform foundations referenced throughout: [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/) and [Material Design 3](https://m3.material.io/).

## What came from each

1. **Expo, expo-native-ui:** platform-first styling (HIG on iOS, Material 3 on Android, never mixing them), semantic platform colors, native controls and SF Symbols, safe-area and scroll inset rules, keyboard and form behavior, the four screen states, and the "walk the primary task before calling it done" check.
2. **Expo, expo-design-system:** adopt-before-you-build, a single `src/theme/` entry point, the 4-point spacing scale, named text styles, the component contract (variants, sizes, states, style override, accessibility), composition over configuration, when to extract a component, the four-principle self-critique, and the 20 named tells of generated mobile UI.
3. **Anthropic, frontend-design:** grounding the design in the subject, audience and primary job; writing a compact design plan and reviewing it against the brief before coding; calling out the default looks that generated design falls into; spending boldness in one place; restraint ("remove one accessory"); and treating interface copy as design.
4. **Expo, expo-animation:** the frequency gate, naming the purpose of motion, the cheapest-tool ladder, transform/opacity only, springs for finger-driven motion with duration and damping-ratio values, ease-out curves and durations, UI-thread rules, press feedback, haptics rules, reduced motion, and the "never ship" table.
5. **Vercel, Web Interface Guidelines:** the terse `file:line` review format, accessibility basics (labels, roles, semantic elements first), focus and form rules (never block paste, inline errors, correct input types), content resilience for long and empty content, `Intl` formatting, copy rules (specific button labels, errors with a fix), and the anti-pattern list. Translated from web to React Native.
6. **Vercel, react-native-skills:** priority on list performance (virtualize, memoize items, stable callbacks, item types), `expo-image`, `Pressable` over touchables, native navigators, menus and modals, `onLayout` over `measure()`, and rendering gotchas (text in `<Text>`, no falsy `&&`).
7. **Callstack, react-native-best-practices:** measure, optimize, re-measure, validate; no speculative memoization; profiling on release builds; FPS and time-to-interactive as the two metrics that users feel.
8. **Software Mansion, react-native-best-practices:** Gesture Handler version checks (builder versus hook API), `GestureHandlerRootView`, never calling JS functions directly from UI-thread gesture callbacks, `scheduleOnRN` instead of the removed `runOnJS`, and checking the installed Reanimated version before using CSS transitions.
9. **Google Labs, Stitch taste-design and design-md:** the density / variance / motion dials, one accent with controlled saturation, naming colors by role with hex values, describing shape and depth in words plus numbers, the `DESIGN.md` structure, and the bans on invented metrics, filler copy and generic placeholder names.
10. **Figma, figma-design-to-code:** when a design exists, implement from structured design data with the screenshot as the visual target, reuse existing components and tokens before creating new ones, convert absolute positioning to native layout, use every exported asset exactly, and verify the rendered result.

## Where the sources disagreed

- **Entrance animations.** Stitch's taste-design favors staggered reveals and perpetual micro-motion; Anthropic's frontend-design and Expo's expo-animation say routine screens should just appear. On mobile, where screens are revisited many times a day, the frequency gate wins: entrances and loops are for rare moments only.
- **Fonts.** Web-oriented skills push away from Inter and toward distinctive families; Expo prefers the system font for native feel and Dynamic Type. This skill defaults to the system font and allows one deliberate brand family, loaded per weight.
- **Inline styles versus `StyleSheet.create`.** Expo prefers inline styles; Vercel prefers `StyleSheet.create` or NativeWind. This skill defers to the project's existing styling system and asks only for consistency and tokens.
- **Button label case.** Vercel's web guidelines use Title Case; Apple and Google's mobile guidance and Anthropic's skill use sentence case. This skill uses sentence case unless the brand says otherwise.

## Version 1.1.0 (15 December 2026)

The web companion skill (`nextjs-ui-ux` v1) produced a real landing page that followed every rule and still looked like a template. The same weaknesses were in this skill, so it got the same fixes, written in this skill's own words: gather references before designing (Mobbin, Page Flows, store editorial picks, the subject's world), start the palette from the app icon, sketch three directions and commit to one, a mandatory screenshot review on a simulator or device with a scoring rubric and at least two rounds (`references/visual-review.md`), a ship gate for placeholders, and five new tells (calm-app look, icon tile grid, brand mismatch, fake controls, shipped placeholder). The "show the model good references first" idea was also the theme of short Instagram reels the repository owner shared (captions read, 15 December 2026); nothing else was taken from them.

## Version 1.2.0 (15 December 2026)

A site rebuilt with the previous version still had too few sections and almost no images beyond the hero. This version adds a research step (study six to eight comparable pages or apps, list their sections or screens and visuals, and derive the plan from them, with a minimum depth for marketing pages) and a visual-asset step (a visual for every section or key screen, asked for, made or licensed, with an honest account of what Claude cannot make). The screenshot review now fails sparse or text-only pages. Asset and animation libraries named in `references/visual-assets.md` (Mobbin, Page Flows, Unsplash, Pexels, unDraw, Open Peeps, LottieFiles, Rive, Lucide, Phosphor) are pointers only; the skill tells the model to read each licence at the time of use.

## Licenses

- MIT sources: Expo, Vercel (both repositories), Callstack, Software Mansion.
- Apache-2.0 sources: Anthropic `anthropics/skills` (frontend-design ships its own `LICENSE.txt`), Google `stitch-skills`.
- Figma `mcp-server-guide` had no license file at the commit read, so nothing from it is reproduced; only its workflow ideas are summarized.

This skill has no license of its own yet; the repository owner decides that. All trademarks belong to their owners; their mention here is for credit only and does not imply endorsement.
