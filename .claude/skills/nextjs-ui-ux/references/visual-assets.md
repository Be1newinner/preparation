# Visual assets

How to make sure a page is not just type on colored backgrounds: plan a visual for every section, get real assets from the user, and make or source the rest honestly. Use it with the section plan in `landing-pages.md` §11.

## Contents

1. The rule
2. What Claude can and cannot make
3. Plan a visual for every section
4. Ask for real assets first
5. The product's own screens
6. Hand-built SVG: illustrations, icons, diagrams
7. Licensed photos, illustrations and icons
8. 3D and rich hero visuals
9. Canvas, shaders and generative texture
10. Handling, performance and credits

## 1. The rule

**Never ship a text-only marketing page.** Every section has a visual anchor (a product screen, a photo, an illustration, a diagram, an icon set used with purpose, a short video, a 3D object, a data visual) unless it is deliberately typographic. At most one or two sections per page may be type only, and they should be chosen for that (a manifesto line, the FAQ), not left that way because nothing was made.

Visuals are part of the build, not decoration added later. A page whose only image is a phone mock-up in the hero is unfinished.

## 2. What Claude can and cannot make

Be honest with yourself and the user:

- **Can make:** SVG illustrations, icons, patterns, diagrams and charts written by hand; HTML/CSS recreations of the product's own screens; device frames; CSS and canvas effects; three.js or React Three Fiber scenes built from primitive shapes; animations of all of these. With web access, it can also find and download licensed photos, illustrations, icons and 3D models.
- **Cannot make from nothing:** photographs, photorealistic or richly painted illustrations, detailed 3D models, video footage, or screenshots of an app it cannot run. If the environment offers an image-generation tool, it may be used for illustration or texture with the user's agreement, but never for fake screenshots, fake product photos or fake people in testimonials.

When a section needs something Claude cannot make, do one of these, in order: ask the user for it; find a licensed asset that fits; build the best honest SVG or CSS alternative; and list what would improve it in your output.

## 3. Plan a visual for every section

Add a "visual" column to the section plan. For each row, write the kind and the source:

```
| Section            | Visual                                   | Source                          |
| Hero               | call screen + chat screen, overlapping   | app screenshots from user (asked) / HTML rebuild meanwhile |
| Feature: matching  | listener picker screen, cropped          | HTML rebuild of the real screen |
| How it works       | path diagram with three screens          | hand-built SVG + screens        |
| Safety             | four line icons, one illustration        | Lucide icons; SVG illustration  |
| Listener stories   | portrait photos                          | ask user; else licensed photos  |
```

Read the column top to bottom: there should be variety (not phones everywhere, not icons everywhere), and the visuals should all belong to one direction (same palette, line weight, corner style, photo treatment).

## 4. Ask for real assets first

Real assets beat anything made or sourced. Ask early, in one message, for: logo (SVG) and app icon, product screenshots at full resolution, photos they own (team, place, community, product), brand guidelines, and any illustrations or 3D files they already have. `section-research.md` §8 has the full list. Carry on with stand-ins while you wait, and swap them in when the files arrive.

## 5. The product's own screens

For a software product, its screens are the most convincing visual there is.

- **If you can run the app** (web app, Expo web, a simulator), take real screenshots of the key moments with realistic, non-personal data, and crop them to the part that matters.
- **If you have its source but cannot run it**, rebuild the key screens faithfully in HTML/CSS from the source's components and tokens.
- **If you have neither**, rebuild the screens from the brief and the store listing, keep them true to what the product really does, and tell the user they are recreations to be replaced with real screenshots.
- Put screens in a realistic device frame (correct aspect ratio, corner radius, status bar) or crop them to the screen's edge. Compose two or three at different depths or angles (CSS 3D transforms) rather than one centered phone.
- Decorative screens are `aria-hidden`, have no hover or pointer styles, and contain nothing that looks like a live control on the page.

## 6. Hand-built SVG: illustrations, icons, diagrams

Hand-written SVG is Claude's strongest original visual. Make it look designed:

- **Build from the subject's world**, not generic shapes: for a late-night listening app, a phone glowing in a dark room, headphones, a window with the moon, two speech lines meeting; for a bakery, the actual loaves and the oven.
- **One style system:** a fixed palette taken from the brand (three to five colors plus the page background), one stroke width or a consistent filled style, one corner radius, the same light direction. Write it down in the design plan.
- **Compose, don't scatter:** a clear focal object, overlapping planes for depth, generous negative space, and a silhouette that reads when small.
- **Keep it editable:** `viewBox`, no fixed width and height, colors as CSS variables (`fill="var(--accent)"`) so dark mode works, grouped and named layers, under about 20 KB per illustration.
- **Diagrams** (how it works, data flow, matching) are often better than illustrations: simple shapes, real labels in HTML text where possible, and arrows that show a real sequence.
- **Icons:** one family for the whole site. Prefer an established open-source set (for example Lucide, Phosphor, Tabler, Heroicons or Material Symbols, each under a permissive licence; check the licence file of the version you use) over drawing your own, and use them with purpose, not one per bullet.
- Review every illustration at its displayed size in the screenshots. Lumpy curves, misaligned strokes or clip-art people are worse than no illustration.

## 7. Licensed photos, illustrations and icons

When the page needs photographs or richer illustration than SVG can give, and the user has none:

- **Where to look:** free photo libraries such as Unsplash and Pexels, the Openverse search of openly licensed media, and illustration libraries such as unDraw and Open Peeps. Each has its own licence; read the licence page and the item's own page at the time you use it, because terms differ and change.
- **What to check:** commercial use allowed, modifications allowed if you crop or recolor, attribution required or not, model and property releases for identifiable people and places (be careful with sensitive subjects such as health), and no trademarked products or logos in shot.
- **What to choose:** candid, specific and local images that fit the audience and direction (for an Indian audience, Indian people and places); one treatment for all photos (crop ratio, color grade, duotone in brand colors); never the generic stock look of people pointing at laptops.
- **How to use:** download into the project (`public/images/...`), never hotlink; record the source, author, licence and URL in a `CREDITS.md` or the footer when the licence asks; tell the user which images are stock so they can replace them with their own.
- Never present stock people as real users, listeners, customers or testimonial authors.

If you have no web access, give the user specific search terms and the kind of image for each slot, and use a designed SVG or CSS composition until they add the files.

## 8. 3D and rich hero visuals

Use 3D only when the direction calls for it and the page can afford it.

- **CSS 3D** (`perspective`, `rotateX/Y`, layered transforms) covers most needs: tilted device stacks, floating cards, depth on scroll. Cheap, accessible, no library.
- **three.js or React Three Fiber** for a real scene: build it from primitives and simple custom geometry (a stylized phone, headphones from tori and cylinders, abstract objects from the subject), or load a licensed glTF model. Free model sources include Poly Pizza and Sketchfab's downloadable models; each model carries its own licence (often CC0 or CC BY with attribution). Check before use.
- **Spline or other design tools:** if the user has a scene, embed it; you cannot author one there.
- **Rules:** lazy-load the 3D code after the first paint; show a static poster image first and when WebGL is unavailable; pause when off-screen; respect reduced motion; cap pixel ratio at 2; test on a mid-range phone. The page must work and look finished without the 3D.

## 9. Canvas, shaders and generative texture

Noise gradients, grain, particles, a waveform drawn from real audio levels, a map of real places: these can carry a direction when tied to the subject. Keep them subtle behind content, give them a static fallback, pause them for reduced motion, and never let them be the only visual on a page.

## 10. Handling, performance and credits

- Use `next/image` (or `<img>` with `width`, `height`, `loading`, `decoding` and `srcset` in plain HTML) with real dimensions; modern formats (AVIF/WebP); the hero image preloaded and everything else lazy.
- Inline small SVGs used once; use a sprite or components for repeated icons.
- Meaningful images get `alt` text that says what they show; decorative ones get `alt=""` or `aria-hidden`.
- Keep a list of every third-party asset with its licence, and include it in your output.
