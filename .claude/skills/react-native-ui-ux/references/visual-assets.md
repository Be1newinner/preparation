# Visual assets and screen research

How to decide what an app's screens should contain by studying comparable apps, and how to give screens real visuals instead of text on plain backgrounds.

## Contents

1. Research comparable apps first
2. What Claude can and cannot make
3. Where screens need visuals
4. Making and sourcing visuals
5. Store listing screenshots
6. Handling and performance

## 1. Research comparable apps first

Before designing a flow or a main screen, study how five to eight good apps handle the same job: two or three direct competitors, two or three category leaders, and one or two excellent apps from another category. Mobbin and Page Flows show real screens and full flows; the app stores' own screenshots show what each app chose to lead with.

For each, list the screens in the flow and, for the main screen, what it shows and in what order. Keep the steps and content that most of them share (users expect them), take one or two ideas from the best, and add what only this product has. Write the result as a screen inventory in the design plan. If you cannot browse, work from what you know of well-known apps, say so, and name two or three apps the user can check.

## 2. What Claude can and cannot make

- **Can make:** SVG illustrations and icons (rendered with `react-native-svg` or as components), diagrams, gradients and shapes, Skia drawings, Reanimated animations, simple three.js or React Three Fiber scenes from primitive shapes, and faithful screenshots of the app when it can run it.
- **Cannot make from nothing:** photographs, richly painted or photorealistic illustration, detailed 3D models, Lottie or Rive animations of real complexity, or video. Ask the user for these, or find licensed ones, and say clearly what is a stand-in.

## 3. Where screens need visuals

Not every screen needs art; most product screens are content. These do:

- **Empty states:** a small illustration from the app's world, a one-line reason and a next action.
- **Onboarding and permission prompts:** one visual per step that shows the benefit, not a generic icon.
- **First-run and success moments:** the app's one memorable visual or motion.
- **Content cards and profiles:** real images or well-designed fallbacks (initials on brand color, a pattern), never grey boxes.
- **Errors and offline:** a light, specific visual plus a recovery action.

## 4. Making and sourcing visuals

- **One illustration style** for the whole app: palette from the app icon, one stroke width or fill style, one corner radius. Write it in the design plan. Build from the subject's world.
- **Icons:** SF Symbols on iOS and Material Symbols on Android, or one open-source family across both (for example Lucide or Phosphor) if the app has a deliberate cross-platform look.
- **Licensed assets:** photo and illustration libraries (for example Unsplash, Pexels, unDraw, Open Peeps), animation libraries (LottieFiles, Rive community files) and 3D model sites each have their own licence. Read the item's page at the time of use, check commercial use, modification and attribution, keep a credits list, and bundle the files in the app rather than loading them from a third-party URL.
- **Motion assets:** Lottie (`lottie-react-native`) or Rive for illustrated animations, only for rare moments, with a static frame for reduced motion.
- **3D:** only where the direction calls for it; lazy-load, show a static image first, and test on a mid-range Android phone.
- Never present stock people as real users, helpers or reviewers.

## 5. Store listing screenshots

The store screenshots are the app's landing page. Plan them like one: research what the category's top listings lead with, show the real app on the first two screenshots with a short benefit caption each, keep one visual style, and follow each store's current size and content rules.

## 6. Handling and performance

Use `expo-image` with explicit sizes, placeholders and caching; bundle small images and SVGs; provide `accessibilityLabel` for meaningful images and hide decorative ones from screen readers; keep illustration files small.
