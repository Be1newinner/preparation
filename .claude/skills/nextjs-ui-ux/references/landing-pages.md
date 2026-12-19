# Landing pages

How to plan a marketing or landing page so it reads as a designed story about one product, not a template filled with that product's words. Decide which sections it needs with `section-research.md`, give each a visual with `visual-assets.md`, set the look with `design-direction.md`, and check the result with `visual-review.md`.

## Contents

1. Why landing pages come out generic
2. One message, one action
3. Edit the content before laying it out
4. Give every section its own form
5. The first screen
6. Showing the product
7. Proof, safety and trust
8. The call to action and store badges
9. FAQ, footer and legal
10. Motion on a landing page
11. A section plan template

## 1. Why landing pages come out generic

Asked for a landing page, a model fills a remembered skeleton: hero with headline and two buttons, a grid of six or eight icon tiles, three numbered steps, testimonial or trust cards, a tinted call-to-action band, an FAQ accordion and a dark four-column footer, with backgrounds alternating white and pale tint. Each section is centered in the same container, opens with the same left-aligned H2 and grey subtitle, and gives every item equal weight.

The skeleton is not wrong; it is empty. It would fit any product, so it says nothing about this one. Every section has the same visual weight, so nothing is memorable. Readers skim it as "a startup page" and leave.

## 2. One message, one action

- Write the page's single message in one sentence a visitor could repeat to a friend. Every section supports it or goes.
- Pick one primary action (install, sign up, book). Repeat it two or three times, the same label each time. Secondary actions are text links.
- Write the copy before the layout. The design serves the words; if the words are vague, no layout will save them.

## 3. Edit the content before laying it out

- **Rank the features.** Choose the two to four that make someone install. Give each its own section with its own visual (a screen, an illustration, a short loop) and a benefit-led headline. List the rest in one compact list with small visuals. Eight equal tiles say "we could not decide", but so does a page that mentions its main features only in a list.
- **Merge sections that say the same thing.** "How it works" and "features" often overlap. Merging is not the same as thinning: the page still needs the depth in `section-research.md` §5.
- **Cut sections that exist only because templates have them.** No stats row without real, sourced numbers. No testimonials without real, permitted quotes. No logo wall without real customers.
- **Keep what the subject needs.** For health, money, safety or children, trust and safety information is part of the message, not an afterthought; design it as carefully as the hero.

## 4. Give every section its own form

Choose each section's composition from its content. Neighboring sections should differ in at least two of: width (contained or full-bleed), background (light, dark, brand color, image), density, alignment, and type size.

| Content | Forms that fit better than an icon grid |
| --- | --- |
| Two or three main features | Alternating rows of real screen + one large sentence; a horizontal scroll of phone screens; one feature per screen with a huge headline |
| A process or sequence | A single line or path with steps along it; the actual screens in order; a numbered list in large type (numbers only because it is a sequence) |
| Many small features | A plain two-column list with small icons or none; a sentence that names them; a "and also" line |
| Safety, privacy, trust | Plain statements in large type; a quiet list with a clear heading; a distinct, high-contrast block for emergency or critical information |
| Quotes from real people | One large quote at a time; a quote set beside the person's photo; never a carousel of five identical cards |
| A second audience (sellers, partners, listeners) | A full-bleed section in the brand color or a photograph, so it reads as a different door |
| FAQ | Plain questions and answers in two columns on desktop, or native `<details>` with clear styling; not the visual climax of the page |

Also vary vertical rhythm: some sections tall and airy, some compact. Let one section be almost only type. Let one section be almost only image.

## 5. The first screen

The first screen decides whether anyone reads on. It shows, at 375 px and at 1440 px without scrolling:

- what the product is and who it is for, in a headline written in the visitor's words;
- the product itself, or the most characteristic thing in its world (see `design-direction.md` §10);
- the one primary action.

Options, chosen for the subject: a very large headline with the product beside or below; a full-bleed photograph with type over it; a live, interactive demo; a single striking type treatment with the product revealed on scroll. The headline is the largest type on the site. Avoid the default of a medium headline, two buttons and an abstract illustration in a white card.

On phones, the headline and the action fit in the first screen; the product image may start below the fold but should be visible as you begin to scroll.

## 6. Showing the product

- **Mobile apps:** real screenshots of the app in a device frame, or cropped to the phone's outline with real radius and shadow. Show the moment that matters (the call screen, the result, the chat). Two or three screens at different angles or overlapping read as a product; one centered phone reads as a template, so compose them.
- **Web apps:** a real screenshot at a size where its text is legible, or an embedded interactive demo. Crop to the interesting part rather than shrinking the whole UI.
- **No screenshots yet:** rebuild the key screens in HTML/CSS from the app, mark them as mock-ups to the user, and keep them `aria-hidden` with no fake interactive affordances on the page.
- **Beyond the hero:** show the product again further down: one screen per main feature, and a look-inside section (gallery, carousel or demo). See `visual-assets.md` §5.
- **Physical or service products:** photography of the real thing, people and places.

## 7. Proof, safety and trust

- Only real proof: named quotes with permission, real ratings with their source and date, real counts. Never invent them; leave the section out instead.
- Safety and privacy claims are specific ("calls are not recorded", "listeners see only your alias") and link to the policy that backs them.
- Critical information (emergency numbers, medical disclaimers) is visible, high-contrast, and tappable (`tel:` links), placed where a person in need will see it, and repeated in the footer.

## 8. The call to action and store badges

- Label buttons with the action and the result ("Get it on Google Play", "Start free trial"), never "Learn more" twice.
- **App store badges are official artwork.** Use the Google Play badge from Google's Partner Marketing Hub and the App Store badge from Apple, in the page's language, unmodified, at least 28 px tall for Google Play, with clear space around them. Do not imitate them with a styled button and a download icon. A separate primary button that says "Get the app" may link to the store too.
- On phones, consider a compact sticky action bar after the hero scrolls away, if it does not cover content or the system bar.

## 9. FAQ, footer and legal

- FAQ answers are short and real. Native `<details>`/`<summary>` is accessible and needs no JavaScript.
- The footer carries the legal entity's real name, policies, contact, and any critical numbers. A placeholder like `[Company legal name]` in a footer is a shipped bug; the ship gate in `visual-review.md` catches it.
- The footer can be calm. It does not need four columns if there are six links.

## 10. Motion on a landing page

A landing page is seen rarely, so it can afford one orchestrated moment: a page-load sequence for the hero, a headline revealed line by line, a product that rises into place on scroll, layers moving at slightly different speeds. Choose one and do it well; do not fade-and-slide every section. Recipes and safety rules (reduced motion, performance, no hijacked scrolling) are in `interaction-and-motion.md` §11.

## 11. A section plan template

Write this as part of the design plan, before code:

```
Message: <one sentence>
Action:  <label> -> <destination>
Compared: <the six to eight pages from section-research.md, with dates>
| # | Section      | Why (sites / question)      | Content source   | Visual (kind, source)              | Form                              |
| 1 | First screen | all 7 pages; what is it      | brief            | 2 app screens, overlapping (rebuild) | huge headline left, screens right, dark |
| 2 | <section>    | ...                          | ...              | ...                                 | differs from 1 in width/background/density |
...
Cut: <sections left out, and why: no real content, not needed>
Asked the user for: <assets and content>
Memorable thing: <where it appears>
```

Read the columns top to bottom. If two neighbors share a form, if the form column reads like the default stack in §1, if the page is thinner than `section-research.md` §5 without a stated reason, or if a row has no visual and is not one of the one or two deliberate type-only sections, change the plan before you build.
