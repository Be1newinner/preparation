# Design direction

How to decide what a screen or app should look and feel like before writing code. The goal is a design that could only belong to this product, built on platform conventions so it still feels native.

## Contents

1. Ground the design in the subject
2. The design plan
3. Review the plan against the brief
4. Choosing a direction: three dials
5. Color
6. Typography
7. Layout and composition
8. Writing a DESIGN.md
9. Working from Figma, Stitch or a screenshot

## 1. Ground the design in the subject

Distinctive choices come from the subject, not from a style library. A budgeting app for students, a meditation timer, a field-service app for electricians and a kids' reading app should not share a palette, type voice or density.

Before designing, pin down three things. If the brief does not state them, propose them in one line each and carry on:

- **Subject:** what the product is about, in concrete terms.
- **Audience:** who opens it, where, and how often. A tool opened 50 times a day wants density and speed; an app opened once a week can afford atmosphere.
- **Primary job:** the one thing the main screen must make easy.

Use the subject's own world as raw material: its materials, vocabulary, colors, objects and rhythms. Build with real content from the brief throughout. Placeholder copy makes a design feel as templated as placeholder styling.

**Gather references before you design.** Ask the user for apps they admire, and collect three to five yourself: the best apps in this category and outside it (Mobbin and Page Flows show real app screens; App Store and Play Store editorial picks are another source), plus objects from the subject's world. For each, note the one trait worth borrowing: a type treatment, a color moment, how the main screen is composed. Borrow traits, never whole layouts.

**Start from the brand.** If there is an app icon or logo, the palette starts there. A coral icon on an indigo app reads as two products.

## 2. The design plan

Write this before code. Keep it short; it is a thinking tool, not a deliverable.

```
Subject / audience / job: ...
Palette:   Canvas (#...), Surface (#...), Ink (#...), Muted ink (#...), Separator (#...), Accent (#...)
           -> semantic platform colors for backgrounds, labels, separators; accent is the only brand color
Type:      platform ramp (SF Pro / Roboto) | or <family> for display + platform for body
           largeTitle 34/700, title 22/600, headline 17/600, body 17/400, subhead 15/400, caption 12/400
Layout:    one sentence + ASCII sketch of the main screen
Density:   1-10    Variance: 1-10    Motion: 1-10
Memorable: the one place the design spends its boldness
References: the three to five references and the trait taken from each
Directions: the three directions considered, the one chosen and why the others lost
```

Example ASCII sketch:

```
+---------------------------+
| Today            [avatar] |  <- native large title
|                           |
|  ₹2,340 left this week    |  <- the memorable thing: big, calm number
|  ▓▓▓▓▓▓▓▓░░░░  62%        |
|                           |
|  Recent                   |
|  ─ Groceries      -₹420   |  <- grouped list, hairline separators
|  ─ Metro card     -₹200   |
|                           |
| [ Home ][ Spend ][ Goals ]|  <- native tab bar
+---------------------------+
```

## 3. Review the plan against the brief

Before the plan, sketch three directions in one or two lines each: a safe one, a bold one and one in between, each grounded in the subject's world. Reject the safest unless the brief asks for safe, commit to one, and show the user the choice in two lines before you build anything large. A design that is never committed to comes out as an average of defaults.

Before building, ask of each part of the plan: would I have produced this for any similar app? If yes, it is a default, not a choice. Change it and say in one line what you changed and why.

Common defaults to question:

- a big number with a small label, a row of stats and a gradient accent as the hero of every screen;
- a cream background with a serif display and a terracotta accent;
- a near-black background with one acid-green accent;
- identical rounded cards with the same soft grey shadow for every piece of content;
- the calm-app look: a lavender or pale wash, an indigo accent and a soft glowing orb or blob instead of real content;
- a grid of small icons in tinted rounded squares, one per feature;
- an all-caps tracked label above every heading, numbered markers (01 / 02 / 03) on content that is not a sequence, an arrow appended to every button label.

Any of these is fine when the brief asks for it or the content truly calls for it. They are a problem only when they appear because they are the default.

## 4. Choosing a direction: three dials

Describe the target on three dials from 1 to 10, then hold to them:

- **Density:** airy, gallery-like (1-3) → balanced everyday app (4-7) → cockpit-dense (8-10). Productivity and finance tools sit higher; wellness, reading and onboarding sit lower.
- **Variance:** predictable and symmetric (1-3) → offset, asymmetric (4-7) → expressive, editorial (8-10). On mobile, variance lives mostly in type scale, imagery and one hero moment. Navigation and controls stay conventional.
- **Motion:** still and restrained (1-3) → fluid (4-7) → cinematic (8-10). Whatever the dial, routine interactions still pass the frequency gate in `motion-and-gestures.md`; a high motion dial buys richer rare moments, not animated tab switches.

## 5. Color

- Start from platform semantic colors for backgrounds, labels and separators (iOS UIKit colors, Android Material 3 / dynamic color). They adapt to dark mode, increased contrast and Android wallpaper colors for free.
- Add a brand palette only where the brand needs it: usually one accent and its contrast color, each as an explicit light/dark pair.
- Keep one accent. Keep its saturation under about 80%. Use it for the primary action, selection and focus, not for decoration.
- Avoid pure black `#000000` as a text color on light themes and pure white blocks on dark themes; the platform label colors are already tuned. On OLED dark themes, true black backgrounds are fine and save power.
- Stay in one temperature of grey across the app. Do not mix warm and cool neutrals.
- Name each color by its role ("Primary action", "Destructive", "Muted ink"), not by its hue, so a rebrand changes one file.
- Check contrast in both modes: 4.5:1 for body text, 3:1 for large text, essential icons and control borders.
- Avoid clichés unless the brief asks: purple-to-blue gradients, neon glows, rainbow accents, gradient text on headings.

## 6. Typography

Typography carries most of an app's personality, because most of a mobile screen is text.

- Default to the platform system font (SF Pro on iOS, Roboto / Google Sans on Android) and its text-style ramp. It supports Dynamic Type, every weight, and every script.
- If the brand calls for a custom family, use one, or two that are clearly different in role (for example a characterful display face for large titles and the system font for body). Load every weight you use as its own font file and reference it by `fontFamily`, or iOS will synthesize weights badly.
- Pick a family on purpose, not because it is the usual choice. A downloaded font that only replaces the system font without adding character is a cost with no benefit.
- Build hierarchy from size, weight and color together, not size alone. On mobile, a 34/22/17/15/12 ramp covers almost everything.
- Keep body line length under about 70 characters on tablets and in landscape; constrain the content width rather than stretching text across the screen.
- Use tabular numbers (`fontVariant: ['tabular-nums']`) for prices, timers, counters and columns of figures.
- Let headings wrap. Never truncate the one thing the user needs to read.
- Avoid the generated-page tells: one word in a headline set in a different color or italic for no reason, all-caps labels everywhere, decorative labels above every block.

## 7. Layout and composition

- The primary task is visible without scrolling on a small phone (375 × 667 pt).
- Group related things with proximity and background, not with boxes. iOS inset-grouped lists and Material sections are layout tools in their own right.
- Use distinct spacing steps so proximity carries meaning: tight inside a row, wider between rows in a group, widest between sections.
- Use one screen edge padding everywhere (usually 16 pt) so edges line up across screens.
- Structural devices (dividers, numbering, labels, badges) must encode real information. Numbered markers are for real sequences only.
- Use flexbox and `gap`; never measure the screen with `Dimensions.get()` for layout. Use `useWindowDimensions` when you truly need the size, and design for tablets and landscape by constraining content width and using two panes where the platform does.
- Avoid content-free decoration above the fold: gradient blobs, oversized illustrations, "Swipe to explore" hints.

## 8. Writing a DESIGN.md

For a multi-screen app, write the plan into a `DESIGN.md` at the app root so later sessions and teammates stay consistent. Structure:

```markdown
# Design system: <app>

## 1. Atmosphere
One paragraph: mood, density, variance, motion. ("Calm and airy, like a well-lit reading room. Low density, conventional layout, one expressive number on the home screen.")

## 2. Color roles
- **Canvas** (#F7F7F5 / #0F0F10) - screen background, light / dark
- **Ink** (platform label) - primary text
- **Accent** (#2F6B4F / #7CC4A0) - primary action, selection, focus
(Max one accent.)

## 3. Typography
Families, the ramp with sizes and weights, and what each style is for.

## 4. Shape and depth
Corner radii in words and values ("softly rounded, 12 pt, continuous corners"), elevation levels and when each is used.

## 5. Components
Button, list row, input, sheet, empty state: shape, states (default, pressed, disabled, loading), and behavior.

## 6. Motion
Durations, springs, what animates and what never does.

## 7. Do not
The explicit list of banned patterns for this app.
```

Describe values both in words and in numbers ("generously rounded (16 pt)") so both people and agents read them correctly. `src/theme/` remains the code source of truth; `DESIGN.md` explains it.

## 9. Working from Figma, Stitch or a screenshot

When a design already exists, fidelity beats taste:

- Get the structured design data (Figma MCP `get_design_context`, Stitch project files) and a screenshot. The screenshot is the visual target; the structured data is what you implement from. Never ship the screenshot itself as an image asset.
- Map design values to existing tokens and components first. Reuse a matching component rather than re-creating it with inline styles; add a variant only when nothing fits.
- Translate web-style absolute positioning into flexbox. Keep absolute positioning only where the design truly overlaps layers.
- Use every exported asset (icons, images, SVGs) in the exact place the design puts it. Do not redraw or substitute.
- Decide which parts are interactive and give them real behavior and pressed states; a static design does not show them.
- Verify the rendered screen against the target and fix in-scope mismatches. Note out-of-scope differences instead of silently changing them.
