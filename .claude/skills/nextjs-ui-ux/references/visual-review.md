# Visual review

How to look at what you built and fix it before anyone else sees it. Code that compiles and passes every rule can still look like a template; only a picture shows that. Every build ends with this loop.

## Contents

1. Get pictures
2. What to shoot
3. The rubric
4. The loop
5. Reviewing a live site
6. The ship gate
7. When you cannot render

## 1. Get pictures

Use whatever your environment offers, in this order:

1. **A browser tool you already have:** a Playwright MCP server, Chrome DevTools MCP, Claude in Chrome, or the IDE's preview. Resize the viewport and take full-page and first-screen screenshots.
2. **The bundled script:** `node scripts/screenshot.mjs <url-or-file> [out-dir]` (from this skill's folder) takes the whole set in §2 and reports horizontal overflow and console errors. It needs Playwright (`npm i -D playwright && npx playwright install chromium`).
3. **Playwright directly** in the project's test setup, if it has one (`page.screenshot({ fullPage: true })`).

Run the production build (`next build && next start`) for the final round; development mode adds overlays and can hide layout shifts.

Then open the images and look at them. Reading the HTML is not looking. The script also prints a section audit: how many sections the page has and which have no image, SVG, canvas or video. Treat a flagged section as a problem unless it is one of your one or two deliberate type-only sections.

## 2. What to shoot

- 375 px and 1440 px: the first screen and the full page. 768 px full page once.
- Dark mode at both widths if the site supports it.
- Reduced motion at 375 px, to check that nothing important depends on animation.
- The hover and focus state of the primary action (a short Tab sequence), and any open overlay.
- The reference images next to your first screen, at the same width.

## 3. The rubric

Score each from 1 to 5 and write one line on why. Anything under 4 gets fixed before you finish.

| Test | Question | Typical fixes |
| --- | --- | --- |
| **Template test** | Would a designer recognise this as a template or a generated page within three seconds? Name any tell from `review-checklist.md` §2 you can see. | Revisit the direction; replace the default section stack; real imagery instead of abstract shapes |
| **Swap test** | Put a competitor's logo on it. Would anything feel wrong? If not, nothing here belongs to this product. | Pull more from the subject's world: palette, imagery, copy, the memorable thing |
| **Squint test** | Blur your eyes (or scale the full-page shot down to about 300 px wide). Is there one clear focal point per screen, and does the page have rhythm (light and dark, big and small), or is it an even grey stripe? | Contrast of scale; one full-bleed or dark section; fewer, larger things |
| **Five-second test** | From the first screen alone, at 375 px: what is it, who is it for, what do I do? | Rewrite the headline; move the action up; show the product |
| **Brand test** | Do the colors and shapes agree with the logo, app icon and product screens? | Rebuild the palette from the brand assets |
| **Type test** | Is there a clear size hierarchy (display much larger than body)? Is body text comfortable to read at 375 px, with enough contrast? | Bigger display size, tighter headline leading, darker body text |
| **Craft test** | Alignment, spacing steps, consistent radii, nothing cut off, no orphaned single words in headlines, images crisp, no horizontal scroll at 375 px. | Fix the specific element |
| **Reference test** | Next to your references, does it hold up? What do they do that you did not? | Borrow the missing trait |
| **Depth test** | Does the page cover what the category's best pages cover (`section-research.md` §5)? Would a visitor finish it with questions the page should have answered? | Add the missing sections from the research, with real content |
| **Visual test** | Scroll the full-page shot: does every section have something to look at? Do the main features each have their own visual? Is there more than the hero image? | Add product screens, an SVG illustration or diagram, licensed photos (`visual-assets.md`) |

## 4. The loop

1. Shoot the set in §2.
2. Score with §3. Write the scores and the single worst problem.
3. Fix that problem properly (often it is a direction or composition problem, not a pixel problem).
4. Shoot again. Repeat until no score is under 4, and at least twice in all.
5. Keep the final screenshots and mention or attach them in your output.

Keep a short log of what you changed between rounds. It helps you avoid undoing a fix and it tells the user what you tried.

## 5. Reviewing a live site

When asked to review an existing site, start with screenshots, not code:

- Shoot the set in §2 on the live URL.
- Score with §3 and list the visible problems first, most severe first, each with a screenshot reference and a concrete fix.
- Then check the engineering floor and `review-checklist.md` in the code if you have it.
- Note what is good, too; a redesign should keep what works (often the copy).

## 6. The ship gate

Run these before saying done (adjust the folders to the project) and review every hit:

```bash
# Placeholders and filler that must not reach a visitor
rg -n '\[[A-Z][A-Za-z ]{2,40}\]' app components content public --glob '*.{tsx,jsx,ts,js,html,md,mdx,json}'
rg -n -i 'lorem|ipsum|TODO|FIXME|example\.com|john doe|jane doe|acme|your company|company name' app components content
# Invented numbers and proof
rg -n -i '(10x|99\.9%|[0-9]+k\+ users|trusted by)' app components content
# Imitation store badges built from buttons
rg -n -i 'get it on|download on the' app components
```

Then, by eye in the screenshots: the page passes the depth and visual tests; every visible control works; no decorative mock-up looks like a live control; the legal name, year, contact and policies are real; store badges are the official artwork.

Anything you could not fill goes at the top of your reply as a list for the user, for example: "Still needed: the company's legal name for the footer; real app screenshots for the hero." Also list stock images and recreated screens, with their sources and licences, so the user can replace or keep them knowingly.

## 7. When you cannot render

If no browser of any kind is available, say so plainly. Do not describe how the page "looks". Give the user the shots to take (§2) and the rubric questions (§3) as a short checklist, and keep your design decisions conservative where they depend on seeing the result (exact sizes, overlaps, image crops).
