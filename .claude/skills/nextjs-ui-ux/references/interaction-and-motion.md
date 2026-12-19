# Interaction and motion

How controls should respond and when things should move. Most interfaces need less animation than they have, and better feedback than they have.

## Contents

1. Interaction basics
2. The frequency gate
3. Name the purpose
4. Easing and duration
5. Springs
6. Component recipes
7. Performance rules
8. Reduced motion and touch
9. Debugging motion
10. Never ship
11. Landing-page and scroll-driven motion

## 1. Interaction basics

- **Keyboard everywhere.** Every flow works with Tab, Shift+Tab, Enter, Space, Escape and arrow keys where the WAI-ARIA pattern for that widget says so (menus, tabs, listboxes, comboboxes, radio groups).
- **Visible focus.** Style `:focus-visible` (not `:focus`, which also shows on click) with a ring that has 3:1 contrast against its surroundings. Use `:focus-within` on grouped controls. Sticky headers and overlays must not cover the focused element.
- **Manage focus.** Move focus into dialogs and menus when they open, trap it while open, and return it to the trigger on close. After deleting an item, move focus somewhere sensible, not to `<body>`.
- **Hit targets.** At least 24 × 24 CSS px everywhere and 44 × 44 on touch. Make the label and the checkbox one target. Expand with padding or a pseudo-element rather than enlarging the visual.
- **No dead zones.** If part of a control looks interactive, it is. Whole rows that look clickable are one link or button.
- **Hover is a bonus.** Never put essential information or actions behind hover only. Gate hover effects with `@media (hover: hover) and (pointer: fine)` so touch devices don't get sticky hover states.
- **Press feedback.** Buttons respond on press (`:active`), not only after the request returns.
- **Tooltips** delay the first appearance (around 400–700 ms) and then show instantly for neighbors while the pointer moves along a toolbar. They are a last resort; inline help first. Never put interactive content in a tooltip.
- **Destructive actions** ask for confirmation or, better, offer Undo for a few seconds.
- **Gestures have alternatives.** Every drag, swipe or pinch has a click and keyboard equivalent unless the gesture is the point.
- **Drag cleanly.** Disable text selection and apply `inert` to the rest while dragging, use pointer capture, and add friction rather than hard stops at boundaries.
- **Scroll containment.** Set `overscroll-behavior: contain` in modals, drawers and scrollable panels so the page behind doesn't scroll.
- **Touch polish.** `touch-action: manipulation` on controls removes double-tap-zoom delay; set `-webkit-tap-highlight-color` to match the design.
- **Autofocus** the single primary input on desktop when it speeds the task (search, a login field). Rarely on mobile, where the keyboard jumps up and shifts the layout.

## 2. The frequency gate

Before writing animation code, ask how often a user will see it.

| How often | Decision |
| --- | --- |
| Hundreds of times a day (typing, keyboard shortcuts, command palette, switching tabs in a tool) | No animation. |
| Tens of times a day (hover, list navigation, menus) | Remove, or keep it under about 150 ms and subtle. |
| Occasionally (dialogs, drawers, toasts, page changes) | A standard, short transition. |
| Rarely (first run, onboarding, a success moment, a launch page) | Room for one considered, delightful moment. |

Fade-and-slide-up on every section and lift-on-hover on every card are the generic default and read as generated. One orchestrated moment lands better than many scattered ones.

## 3. Name the purpose

Every animation should do one of these. If you cannot name which, remove it.

- **Feedback:** the interface heard the user (a button presses in).
- **State change:** something became something else (a toggle, a morphing button, an expanding row).
- **Spatial continuity:** where something came from and went (a popover grows from its trigger, a toast leaves the way it came).
- **Preventing a jarring change:** content appearing or disappearing without transition feels broken (height + opacity for inserted rows).
- **Explanation:** showing how something works, mostly on marketing pages.

## 4. Easing and duration

- Entering and responding UI uses **ease-out** (fast start, gentle stop). It feels instant. Use a custom curve, for example `cubic-bezier(0.23, 1, 0.32, 1)`, rather than the weak built-in `ease-out`.
- Moving something already on screen from A to B uses **ease-in-out**.
- **Never `ease-in`** for UI; it feels sluggish because nothing happens at first.
- `linear` is only for continuous motion (progress, spinners, marquees).

Typical durations:

| Element | Duration |
| --- | --- |
| Button press | 100–160 ms |
| Tooltip, small popover | 125–200 ms |
| Dropdown, select, menu | 150–250 ms |
| Dialog, drawer, sheet | 200–400 ms |
| Page or view transition | 200–300 ms |
| Marketing or explanatory sequence | can be longer |

Exits can be faster than entrances (around 70–80% of the enter time).

## 5. Springs

Springs suit anything driven by a pointer or a gesture (drag, swipe to dismiss, elastic overscroll), because they keep velocity and are interruptible. Use a spring library (Motion, React Spring) or the CSS `linear()` easing approximations for springs. Describe springs by perceived duration and bounce: little or no bounce for UI, more only for playful moments.

## 6. Component recipes

- **Buttons:** `:active { transform: scale(0.97) }` with a 100–160 ms transition on `transform`. Skip it on full-width list rows and large cards.
- **Popovers, dropdowns, tooltips:** scale from about 0.95 with opacity 0 to 1, with `transform-origin` at the trigger (Radix and Base UI expose a CSS variable for this). Modals stay centered.
- **Dialogs:** fade the backdrop, scale the panel from 0.96 to 1. Don't slide large panels from far away.
- **Toasts:** enter and exit from the same edge; stack with consistent spacing; pause the timeout while hovered or focused.
- **Inserting or removing list items:** animate height and opacity together, or use the View Transitions API; never let items snap and push content.
- **Entering elements:** `@starting-style` lets CSS transitions animate an element's first render without JavaScript, where supported.
- **Interruptible UI:** prefer CSS transitions over keyframe animations for state changes; transitions retarget smoothly when the state flips mid-animation.
- **Skeletons:** a calm shimmer or none; the layout match matters more than the shimmer.

## 7. Performance rules

- Animate `transform` and `opacity` (and `filter`/`clip-path` with care). Animating `width`, `height`, `top`, `left`, `margin` or `box-shadow` triggers layout or paint on every frame.
- **Never `transition: all`.** List the properties.
- Prefer CSS over the Web Animations API over JavaScript animation libraries. CSS and WAAPI animations of `transform` and `opacity` run on the compositor, so they keep running smoothly when the main thread is busy. JavaScript libraries are right for gestures, layout animations and springs.
- Don't set state on every animation frame or scroll event in React. Use refs, CSS variables, `requestAnimationFrame`, or a library that bypasses React rendering.
- For SVG, animate a wrapping `<g>` or `<div>` and set `transform-box: fill-box; transform-origin: center`.
- Scaling text can blur it; animate a wrapper. Use `will-change` only on elements about to animate, and remove it after.

## 8. Reduced motion and touch

- Respect `prefers-reduced-motion: reduce` in the same change that adds motion. Reduce means fewer and gentler: keep opacity fades and instant state changes, remove movement, parallax, zoom and autoplay.
- Autoplaying motion that lasts more than five seconds next to other content needs pause, stop or hide controls. Prefer muted `<video>` over animated GIFs, with a still poster for reduced motion.
- On touch devices, hover effects should not stick after a tap (gate them on `(hover: hover)`).

## 9. Debugging motion

- Slow animations down (DevTools Animations panel, or multiply durations by 5–10) to see easing and origin problems.
- Step frame by frame; look for flashes at the start and end.
- Test on a real mid-range phone and with CPU throttling; smooth on a laptop says little.
- Check the Performance panel for long tasks and layout/paint work during the animation.

## 10. Never ship

| Instead of | Do |
| --- | --- |
| `transition: all 300ms` | `transition: transform 200ms var(--ease-out), opacity 200ms var(--ease-out)` |
| `transform: scale(0)` entrance | `scale(0.95)` + `opacity: 0` |
| `ease-in` on a dropdown | a strong ease-out curve |
| Popover scaling from its center | `transform-origin` at the trigger |
| No `:active` state on buttons | a small scale-down on press |
| Animating a menu used 100 times a day | no animation |
| Staggered fade-in on every list, every visit | content that is simply there |
| Animating `height` with JS every frame | `grid-template-rows: 0fr → 1fr`, a View Transition, or a layout-animation library |
| Hover-only actions | visible actions or a keyboard path, with hover as polish |
| Infinite decorative loops | a single meaningful moment, paused for reduced motion |

## 11. Landing-page and scroll-driven motion

Marketing pages are seen rarely, so the frequency gate allows more here: one orchestrated moment that tells the story, not a fade on every section.

**Pick one moment.** Good candidates: a hero that assembles on load (staggered by 60–100 ms, finished within about a second); a headline revealed line by line or word by word as it enters; the product rising or turning into place as you scroll to it; two or three layers moving at slightly different speeds for depth. Everything else is simply there.

**CSS scroll-driven animations first.** `animation-timeline: view()` (progress while an element crosses the viewport) and `scroll()` (progress of a scroll container) run off the main thread and need no library. They are in Chrome and Edge from 115, Safari from 26 and Firefox from 159, so they are now in every major engine. Still treat them as an enhancement: the page must look finished without them.

```css
@media (prefers-reduced-motion: no-preference) {
  @supports (animation-timeline: view()) {
    .reveal {
      animation: reveal linear both;
      animation-duration: 1ms; /* some engines need a non-zero duration */
      animation-timeline: view();
      animation-range: entry 10% cover 35%;
    }
  }
}
@keyframes reveal {
  from { opacity: 0; transform: translateY(24px); }
  to   { opacity: 1; transform: none; }
}
```

**When to use a library.** Pinning a section while its content changes, scrubbed sequences across several elements, and text splitting are easier with GSAP (ScrollTrigger, SplitText; free for commercial use, including the plugins that used to be paid) or Motion (`useScroll`, `useTransform`). Load it only on the page that needs it, in a client component, and clean up on unmount.

**Rules for all of it**
- Only `transform` and `opacity` (and `clip-path` with care). No animating layout properties on scroll.
- Never hijack or smooth-scroll the wheel by default; scroll speed and direction stay the user's. No scroll-jacked carousels.
- Text must be readable without the animation: split text keeps real words in the DOM and an accessible name on the whole line.
- Reduced motion: no movement, parallax or pinning; content is shown in its final state. Wrap scroll-driven CSS in a reduced-motion query as above.
- Keep it short: a reveal finishes within the first third of the element's trip through the viewport, so people never read half-faded text.
- Check it in the screenshots with reduced motion (`visual-review.md` §2) and on a throttled phone profile.
