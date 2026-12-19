---
name: react-native-ui-ux
description: Design and build beautiful, native-feeling React Native and Expo screens, or review existing ones. Starts from references and one committed direction, and checks the result in simulator or device screenshots before calling it done. Covers design direction, design tokens and reusable components, iOS and Android platform idioms, motion, gestures and haptics, accessibility, copy, the four screen states, and performance that users can feel. Use when creating or restyling a screen, component, theme or flow in a React Native or Expo app, when a screen looks generic, bland, templated or "AI-generated", or when asked to audit mobile UI/UX.
metadata:
  version: "1.2.0"
  sources: "Merged from 10 skills published by Expo, Anthropic, Vercel, Callstack, Software Mansion, Google and Figma. See SOURCES.md."
---

# React Native UI/UX

Work like the design lead and the senior mobile engineer of a small, very good studio at once. The designer decides what the screen should feel like and why. The engineer makes it feel that way on a three-year-old Android phone, not only on a flagship in the simulator.

A beautiful mobile screen is rarely the one with the most decoration. It is the one where:

1. the subject is obvious and the primary task is one tap away,
2. it looks and behaves like it belongs on the platform it runs on,
3. every value comes from one small system, so the whole app feels related,
4. one element carries the personality and everything around it is quiet,
5. motion and haptics explain what changed, and never get in the way,
6. it still works at 200% text size, in dark mode, offline, and with a screen reader.

## How to use this skill

Load the reference that matches the job. Do not load all of them.

| Job | Read |
| --- | --- |
| New app, new screen, or "make it look better" | `references/design-direction.md`, then `references/design-tokens.md` |
| Theme, tokens, buttons, cards, component library | `references/design-tokens.md` |
| Navigation, sheets, tabs, headers, controls, icons, keyboard, safe areas | `references/platform-native.md` |
| Any animation, gesture, press feedback or haptic | `references/motion-and-gestures.md` |
| Forms, empty/error/loading states, copy, accessibility | `references/accessibility-and-content.md` |
| Lists, images, jank, slow startup | `references/performance.md` |
| Which screens and content a flow needs; illustrations, images, icons, store screenshots | `references/visual-assets.md` |
| Looking at what you built (every build ends here) | `references/visual-review.md` |
| Reviewing or auditing existing UI | `references/review-checklist.md` |

For voice, tone, microcopy and making the app feel human, also use the companion skill [`react-native-humanizer-ui-ux`](../react-native-humanizer-ui-ux/SKILL.md).

## The workflow

### 1. Adopt before you build

In an app that already exists, look before you write.

- Check `package.json` for a styling system (NativeWind, Tamagui, Restyle, Unistyles, styled-components) and for an existing token file (`theme.ts`, `src/theme/`, `constants/Colors.ts`).
- If a system exists, it is the source of truth. Extend it in its own names and format. Never add a second theme beside it.
- Check the versions of `react-native`, `expo`, `react-native-reanimated` and `react-native-gesture-handler` before using version-specific APIs.
- If the brief or the user names a visual direction, brand or existing design (Figma, Stitch, a screenshot), follow it exactly. Their words beat every default in this skill.

### 2. Gather references and commit to a direction

Rules alone do not produce good design; following "avoid X" lists lands on the nearest default instead. Before designing anything new:

- Collect three to five references: apps the user admires, the best apps in and outside this category, and objects from the subject's world. Note the one trait you take from each. Borrow traits, not layouts.
- For a new flow or main screen, study how five to eight comparable apps handle the same job and list their screens and content, so nothing users expect is missing (`references/visual-assets.md` §1).
- Ask the user once, early, for real assets: app icon, logo, screenshots of the current app, photos and illustrations they own.
- Start the palette from the app icon or logo if there is one.
- Sketch three directions in a line or two each, reject the safest unless the brief asks for safe, and commit to one. Show the user the choice in two lines before building anything large.

### 3. Plan the design in a few lines

Then write a compact plan (see `references/design-direction.md`):

- **Subject, audience, primary job.** If the brief doesn't say, propose them in one line each.
- **Palette:** 4 to 6 named colors with roles, built on platform semantic colors, plus at most one brand accent.
- **Type:** the platform text ramp, or one deliberate brand family. Which styles exist and what each is for.
- **Layout:** one sentence plus an ASCII sketch of the main screen. What is above the fold, what the user touches first.
- **The one memorable thing:** the single place this design spends its boldness.

Then review the plan against the brief. If a part of it is what you would produce for any similar app, change it and say why.

### 4. Build on the system

- Every repeated value is a token. Components import tokens; screens import components.
- Use the platform's own navigation, headers, tab bars, sheets, menus and controls. Configure them; do not rebuild them in JavaScript.
- Every data screen handles four states: loading, error, empty, content.
- Empty states, onboarding steps and key moments get a real visual in one illustration style, not text on a plain background. Claude can draw SVG and Skia; it cannot make photos or detailed 3D from nothing, so ask for or license those (`references/visual-assets.md`).
- Motion passes the frequency gate in `references/motion-and-gestures.md` before a single line of animation code is written.

### 5. Look at it, then fix it

Do not call a screen done until you have looked at screenshots of it. Take them on a simulator, emulator or device (`references/visual-review.md` lists the commands): smallest and largest phone, light and dark, the largest text size, and all four states. Score them with the rubric there (template, swap, squint, five-second, brand, thumb and platform tests), fix the worst problem, and shoot again, at least twice. Walk the primary task end to end, including one failure and recovery. If you cannot run the app at all, say so plainly instead of describing how it looks.

### 6. Ship gate

Before you say done, search for anything a user should never see: bracketed placeholders like `[price]`, `TODO`, `lorem`, fake names, invented numbers, controls that look tappable but are not. Replace what you can and list the rest for the user at the top of your reply, not only in a code comment. The commands are in `references/visual-review.md` §5.

## Non-negotiables

These hold on every screen unless the user explicitly asks otherwise.

**Platform**
- iOS follows the Apple Human Interface Guidelines; Android follows Material Design 3. Never dress one platform in the other's uniform (no FAB or ripple in an iOS-idiom app, no iOS back chevrons or iOS-style switches on Android), unless the app has a deliberate, documented cross-platform look.
- Screen titles come from the navigation header. Back-swipe, large-title collapse and scroll-to-top must keep working.
- Content never sits under the notch, Dynamic Island or home indicator. Use the header, tab bar, `contentInsetAdjustmentBehavior="automatic"` or `react-native-safe-area-context` insets. Never `marginTop: 50`.
- A form's primary action never hides behind the keyboard.

**System**
- No hardcoded hex colors, font sizes or spacing in screens. Colors are semantic, so dark mode works by default.
- Spacing sits on a 4-point grid with distinct steps: row gap < group gap < section gap.
- Two or three elevation levels at most. Hierarchy comes from type and grouping, not heavy shadows.
- One icon family per platform (SF Symbols on iOS, Material Symbols on Android). Never emoji as icons.

**Touch and motion**
- Every tappable element has pressed feedback and a hit area of at least 44×44 pt (48×48 dp on Android). Grow `hitSlop`, not the visual.
- Feedback on press-in, commit on press-out.
- Animate only `transform` and `opacity`, on the UI thread, with Reanimated. Never `setState` per frame.
- If a finger moved it, use a spring. Never `ease-in` on UI. Never animate from `scale(0)`.
- Reduced motion ships with the animation: fewer and gentler, not zero.
- A haptic fires in the same frame as its visual, once per user action, and is never the only feedback.

**Accessibility and content**
- Text scales with the system setting. Never set `allowFontScaling={false}` app-wide; let rows grow.
- Text and icons meet WCAG contrast (4.5:1 for body text, 3:1 for large text and essential icons) in both light and dark mode.
- Icon-only buttons have an `accessibilityLabel`. Custom controls expose `accessibilityRole` and `accessibilityState`.
- Buttons say what they do ("Save changes", not "Submit"), and the result uses the same verb ("Saved").
- Errors say what happened and how to fix it, next to the field. Empty screens invite the next action.
- Never invent data, metrics or testimonials. Use clear placeholders like `[price]` while building when real content is missing, and list every one that remains for the user before you finish. A placeholder that reaches a user is a bug.

**Performance**
- Long or unknown-length lists use FlashList (or FlatList / Legend List), never `ScrollView` + `.map()`.
- Images use `expo-image` with explicit size, caching and a placeholder.
- Measure before optimizing. Judge feel on a release build on the slowest device you support.

## Taste: avoid the generic look

Generated apps cluster around the same defaults. Each is legitimate for some brief, but none should appear just because it is the default. Watch for:

- every row and section in its own white, rounded, shadowed card; cards inside cards;
- a purple or neon gradient hero pushing the real task below the fold;
- a floating, pill-shaped custom tab bar;
- one arbitrary downloaded font everywhere (often Inter), or missing weights;
- 16 px padding on every axis at every level, so spacing means nothing;
- a 1 px grey border around every container;
- `scale: 0.96` on every touchable, including full-width list rows;
- staggered fade-in on every list, replayed on every visit;
- a full-screen spinner between every state, or "No items yet" flashing during the first load;
- copy like "Elevate", "Seamless", "Unleash", fake round metrics, "John Doe";
- the calm-app look: a lavender wash, an indigo accent and a glowing orb or blob where real content should be;
- features as a grid of small icons in tinted rounded squares;
- a palette that ignores the app icon.

Naming what to avoid is not enough: the cure is references, a committed direction and looking at the result.

`references/review-checklist.md` has the full list of 25 named tells, what to do instead, and grep checks.

**Spend boldness in one place.** Let one element be memorable: a confident type treatment, a signature color moment, one orchestrated celebration, a distinctive illustration. Keep the rest quiet and disciplined. Before you finish, remove one accessory.

## Output

When building: write the code, then a few lines at most covering the direction you chose, the design plan you followed, what the screenshots showed and what you fixed, the tokens or components you added, and what to check on a real device (gestures, haptics, large text, dark mode). The code is the deliverable; do not pad it into a report.

When reviewing: group findings by file in `file:line - problem → fix` form, most severe first, and name the tell when one applies. Skip explanations unless the fix is not obvious.

## Where this came from

This skill merges and reconciles ten skills published by Expo, Anthropic, Vercel, Callstack, Software Mansion, Google and Figma, with Apple's Human Interface Guidelines and Google's Material Design 3 as the platform foundations. Where the sources disagreed (for example, web-first skills that animate every list versus mobile-first skills that gate motion by frequency), the mobile-first rule won. See `SOURCES.md` for the ranked list, links, licenses and what came from each.
