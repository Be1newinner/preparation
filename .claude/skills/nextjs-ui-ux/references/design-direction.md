# Design direction

How to decide what a page or site should look and feel like before writing code. The goal is a design that could only belong to this product, built on web conventions so it still feels fast and familiar.

## Contents

1. Ground the design in the subject
2. References first
3. Three directions, then commit
4. The design plan
5. Review the plan against the brief
6. Three dials: density, variance, motion
7. Color
8. Typography
9. Layout and composition
10. Imagery
11. A worked example
12. Writing a DESIGN.md
13. Working from Figma, a DESIGN.md or a screenshot

## 1. Ground the design in the subject

Distinctive choices come from the subject, not from a style library. A tax tool for freelancers, a ceramics studio, an incident dashboard and a late-night listening app should not share a palette, type voice or density.

Pin down three things. If the brief does not state them, propose them in one line each and carry on:

- **Subject:** what the product is about, in concrete terms.
- **Audience:** who opens it, on what device, when, how often, in what mood. A dashboard used all day wants density and speed; a launch page seen once can afford atmosphere. A page opened at 2 a.m. on a phone by someone having a bad night is a different brief from the same product's investor page.
- **Primary job:** the one thing the first screen must make easy.

Then list the subject's own world, five to ten concrete things: its materials, objects, places, sounds, times of day, vocabulary and artifacts (receipts, tickets, labels, maps, radio dials, notebooks). This list is where palette, texture, imagery and the memorable thing come from. If the list is empty, the design will fall back on the default look.

Collect the brand's real assets now: logo, app icon, product screenshots, photos, existing fonts. Their colors and shapes constrain the palette.

## 2. References first

Models and people both design better after looking at good work. Showing the agent one beautiful hero, typeface or text animation before it builds changes the result more than any list of rules.

**Where references come from, in order:**

1. **The user.** Ask once for two or three sites or screens they like, and one they don't, and what they like about each. A screenshot or a link they send outranks your taste.
2. **The subject's world.** Physical and cultural artifacts from the list in §1: a record sleeve, a train timetable, a pharmacy label, a festival poster, a field notebook.
3. **Curated galleries** of award-level sites and apps (for example Awwwards, Godly, Siteinspire, Land-book for sites; Mobbin and Page Flows for app screens). Look for work in a neighboring subject, not the same one, so you do not copy a competitor.
4. **Your own memory of well-made products**, described in words.

**How to read a reference.** For each, write one line per trait you will borrow, specific enough to build from:

```
Reference: a printed concert poster
- type: one condensed display face at huge size, set tight, breaking across lines
- color: two inks on off-white paper, no gradients
- layout: text and image overlap; nothing sits in a box
- texture: a faint paper grain on the background only
```

Avoid "clean", "modern", "minimal" and "sleek": they describe every template and decide nothing.

**Rules.** Borrow traits, never a whole layout, copy, logo, photo or illustration. Mix at least two references so the result belongs to neither. Note in your output which references you used.

## 3. Three directions, then commit

Write three directions that differ on at least three axes (palette, type, layout, density, motion, imagery). Keep each to five lines:

```
A. "Night radio"   world: late-night radio, a lamp in a dark room
   type: warm grotesk, large and soft; body in the same family
   color: deep ink blue, lamp amber accent, warm grey text
   layout: one column, centered voice-wave signature, generous dark space
   signature: a live waveform that answers to the cursor or scroll
```

Then:

- **Pick one** and give the reason in a sentence tied to the subject and audience.
- **Name the safest of the three and say why you are not using it.** If all three are safe, write a fourth.
- **Show the user** when they are available and the page is public: three short paragraphs and your recommendation. Their choice wins. For an internal tool or a small component, choose yourself and say what you chose.
- **Commit.** Once chosen, carry the direction through every section. A bold hero followed by a generic page is worse than a calm page all the way down.

## 4. The design plan

Write this before code. It is a thinking tool, not a deliverable; keep it short.

```
Subject / audience / job: ...
World:    5–10 objects, places, materials from the subject
References: 2–3, with the traits borrowed from each
Direction: name + one sentence; rejected: B (why), C (why)
Palette:  background, surface, foreground, muted-foreground, border, accent (+ dark values)
          -> CSS variables; accent is the only saturated color unless the direction says otherwise
Type:     <family> for display, <family or same> for body; scale e.g. 14/16/20/28/40/64/96;
          body measure 60–75 characters; tabular numbers for data
Layout:   one sentence + ASCII sketch at 375 px and 1440 px; section plan (see landing-pages.md)
Density 1–10   Variance 1–10   Motion 1–10
Memorable thing: ...
This page will not: the 2–3 default looks it avoids, by name
```

ASCII sketches are cheap and catch layout problems before code does:

```
375 px                         1440 px
+-----------------+            +--------------------------------------+
| logo      menu  |            | logo   nav nav nav          [Get app] |
| H1 three lines  |            | H1 very large, left  | phone with the |
| one-line value  |            | value line           | real app screen|
| [Store badge]   |            | [Store badge]        |                |
| phone, cropped  |            +--------------------------------------+
+-----------------+            | one idea per screen below, each a    |
                               | different composition                |
```

## 5. Review the plan against the brief

Before code, ask of each line: is this a choice for this brief, or what I would produce for any similar page? Imagine a similar prompt (another wellness app, another SaaS) and see whether you would arrive at the same plan. Where you would, change it and say what you changed.

Generated web design clusters around a few looks. All are legitimate for some briefs; none should appear only because it is the default:

1. warm cream background, high-contrast serif and a terracotta or clay accent;
2. near-black background with one acid-green or vermilion accent;
3. broadsheet layout with hairline rules, zero radius and dense columns;
4. the SaaS card kit: identical rounded cards, one radius everywhere, the same soft grey shadow, gradient washes;
5. template chrome: ALL-CAPS tracked eyebrows, `A · B · C` meta strings, monospace small labels, `→` on every link;
6. purple-to-blue gradients, glassmorphism and glowing blobs;
7. **the calm-app look:** lavender or pale grey-violet background, one indigo or violet accent, a glowing sphere, orb or soft blob as the hero image, pastel pill chips, everything rounded. It is the default for anything about wellbeing, mental health, AI or "calm", which is exactly why it says nothing about this product;
8. **the landing-page stack:** hero, a grid of icon tiles (icon in a tinted rounded square, bold title, two grey lines), three numbered step cards, trust cards, a tinted CTA band, an FAQ accordion, a dark footer, with alternating white and pale-tinted section backgrounds. See `landing-pages.md`.

## 6. Three dials: density, variance, motion

Set three numbers from 1 to 10 and let them drive concrete choices.

- **Density.** 2–3: marketing and editorial, generous space, one idea per screen. 5: product pages and settings. 8–9: dashboards, tables, admin tools, 13–14 px type, tight rows.
- **Variance.** How far the layout departs from a centered stack. Low: predictable grids. High: asymmetric splits, overlaps, an editorial grid, type breaking the grid. High variance needs a strong grid underneath. Marketing pages usually want 5 or more; a page at 2–3 looks like a template unless the type is extraordinary.
- **Motion.** Low: state changes only. Medium: purposeful transitions on overlays and navigation, one page-load sequence. High: one orchestrated scroll story on a rarely seen page. Product UI used daily rarely goes above 4. See `interaction-and-motion.md` §11.

## 7. Color

- **Start from the brand and the world.** Sample the logo and app icon; if the icon is coral, an indigo site is a mismatch. Pull the rest from the subject's world list (the amber of a lamp, the blue of a night sky, the green of a ledger).
- Name colors by role: `background`, `foreground`, `surface`, `muted`, `muted-foreground`, `border`, `ring`, `primary`, `accent`, `destructive`, `success`, `warning`.
- Most of the page is neutral, tinted slightly toward the accent's hue. One accent at controlled saturation, spent on the primary action and one or two moments. A second accent needs a reason.
- **Use color in large areas at least once.** A full-bleed section in the brand color, or a dark section in a light page, gives rhythm. Pale tints of the accent behind every section give none.
- Design light and dark together. Dark mode lifts surfaces by lightness, lowers accent saturation slightly, and avoids pure white on pure black.
- Check contrast for every text/background pair in both modes: 4.5:1 for body text, 3:1 for large text and meaningful UI. Muted grey body text on a tinted background is the most common failure.
- Set `color-scheme` on `<html>` and `theme-color` metadata.

## 8. Typography

- Typography carries most of the personality. One family can be enough; two must differ clearly in role.
- **Choose for the subject.** Write one sentence on why this face fits this product. Avoid the faces you reach for on every project unless the brand already uses them: Inter or the system stack for everything, or the same few display faces that generated pages use for every "warm" or "technical" brief. If you chose a face because it is safe, choose again.
- **Use scale as a design tool.** A hero headline at 72–120 px on desktop (with `clamp()` down to about 40–48 px on phones), set tight (line height 0.95–1.1, slight negative tracking for large sizes), next to 16–18 px body text, reads as designed. A 48 px headline beside 18 px text everywhere reads as a template.
- Set a real scale (for example a 1.25–1.333 ratio) and use only its steps. Line height falls as size rises: about 1.5–1.6 for body, 0.95–1.2 for display.
- Body text 16–18 px, under about 75 characters per line, with enough contrast (aim well above 4.5:1; light grey body text on a tinted page is unreadable at night).
- Use `font-variant-numeric: tabular-nums` for numbers that are compared or change.
- Real typographic characters: `…`, curly quotes, non-breaking spaces between numbers and units.
- `text-wrap: balance` on headings; `text-wrap: pretty` on paragraphs where supported.
- Load fonts with `next/font`, only the weights and subsets you use. For Indian and other non-Latin audiences, pick families that cover the scripts you ship (Devanagari for Hindi, for example) and check them in the screenshots.
- Avoid the commonest typographic tells: one accented word per headline, ALL-CAPS labels above everything, labels that add nothing.

## 9. Layout and composition

- Visual structure is information. Borders, numbers, labels and eyebrows encode something true. Number items only when they are a sequence.
- Group with space first, then background, then a hairline. Use a card only for a distinct, movable object (a product, a person, a file).
- **Break the column sometimes.** Full-bleed images, text that overlaps an image, a headline wider than the body column, a section that is a single huge sentence. A page where every section sits in the same centered container is a template.
- **Vary section form.** No two neighboring sections should share the same composition. See `landing-pages.md` §4.
- Prefer CSS grid and flex with intrinsic sizing (`minmax`, `clamp`, `auto-fit`) over measuring in JavaScript.
- Design phone and desktop together. Check 375, 768, 1280 and 1440+ px. Cap content width on ultra-wide screens, but let backgrounds and images run full-bleed.
- Respect safe areas with `env(safe-area-inset-*)` for fixed bars.
- Align every element to something on purpose. Nudge by a pixel when optics beat geometry.
- Sticky headers: give anchored sections `scroll-margin-top` equal to the header height so in-page links do not land under it.

## 10. Imagery

- **Show the product.** For a web app, a real screenshot or a live, interactive demo. For a mobile app, real screens in a device frame (or cropped to the phone's edge), ideally two or three screens showing the main moments. Ask the user for screenshots; if they have none yet, build the screen in HTML/CSS faithfully to the app and say so.
- **Photography** when the subject is people, places or physical things. Real photos from the user beat stock. If you must use stock, choose candid, specific images and treat them consistently (one crop ratio, one color grade).
- **Illustration** only when it has a style that belongs to the brand. Generic flat people and abstract 3D shapes are decoration.
- **Abstract shapes** (orbs, blobs, gradients, glows) are never the main image. They may support a direction that is truly about light or sound, as texture, behind real content.
- Every image has real dimensions, `sizes`, and `priority`/`preload` if it is the hero (LCP).
- Every section needs a visual; how to make SVG illustrations, use licensed assets, recreate screens and add 3D is in `visual-assets.md`.

## 11. A worked example

Brief: a home page for an Android app where people talk anonymously to a real listener, used in India, often late at night.

- **Default result (what v1 produced):** lavender page, indigo accent, a glowing purple sphere in a white card as the hero image, a 4 × 2 grid of icon tiles, three numbered step cards, four trust cards, a tinted call-to-action band with the sphere again, an FAQ, a dark footer. Coral app icon unrelated to the palette.
- **World list:** night, a phone lit in a dark room, a voice, headphones, a table lamp, chai, a terrace, Hindi and English mixed, a call timer, the quiet after a call.
- **Directions:** A "Night radio" (ink blue and lamp amber taken from the coral icon, a voice waveform as the signature); B "Notebook" (paper, handwritten notes, the things people never say aloud, set as large quotes); C "Calm app" (lavender, orb). C is rejected as the category default.
- **Plan for A:** hero is a dark first screen with a very large headline and the real "Talk now" screen in a phone; one sentence each for the two ways to talk, set huge and side by side; safety as a quiet two-column list with the emergency numbers given their own high-contrast block; listeners recruited in a full-bleed amber section; FAQ as plain text. Motion: one waveform that reacts on load and pauses for reduced motion.

## 12. Writing a DESIGN.md

For a design that will grow across many pages or be handed to other agents, record it in a `DESIGN.md` at the project root:

1. **Atmosphere:** three or four adjectives and the world they come from.
2. **References:** the sites and objects used, and the trait taken from each.
3. **Color:** each role with its name, value (light and dark) and when to use it.
4. **Typography:** families, the scale, weights and their jobs.
5. **Shape and depth:** radii in words and numbers, border and shadow rules.
6. **Layout:** grid, max widths, spacing scale, density, how sections vary.
7. **Imagery:** what images are used and how they are treated.
8. **Components:** the core components and their variants.
9. **Motion:** durations, easing, the one signature moment, what never moves.
10. **Voice:** tone, button verbs, how errors and empty states speak.
11. **Do not:** the looks and patterns this product rejects.

Keep it short enough to read in two minutes. Update it when the design changes.

## 13. Working from Figma, a DESIGN.md or a screenshot

- When a design exists, implement it; do not redesign it. The screenshot is the visual target, the structured design data is the spec.
- Map design variables to existing tokens before creating new ones. Reuse components before writing new markup.
- Convert absolute positioning into flex and grid with real responsive behavior.
- Use the exported assets exactly; do not swap icons or images for similar ones.
- Compare a screenshot of the rendered page with the design at the same width before calling it done (`visual-review.md`).
