# Visual review

How to look at the screens you built and fix them before anyone else sees them. Code that compiles and follows every rule can still look like a template; only a picture shows that. Every build ends with this loop.

## Contents

1. Get pictures
2. What to shoot
3. The rubric
4. The loop
5. The ship gate
6. When you cannot run the app

## 1. Get pictures

Use whatever your environment offers:

- **iOS Simulator:** `xcrun simctl io booted screenshot shot.png`. Change appearance with `xcrun simctl ui booted appearance dark` and text size with `xcrun simctl ui booted content_size accessibility-extra-extra-extra-large`.
- **Android emulator or device:** `adb exec-out screencap -p > shot.png`. Dark mode: `adb shell cmd uimode night yes`. Font scale: `adb shell settings put system font_scale 2.0`.
- **Maestro or Detox flows:** a `takeScreenshot` step after each screen of the primary task gives you the whole journey.
- **Expo web preview** with a browser tool, at 375 × 812, as a rough first look only. It does not show native headers, sheets, fonts or haptics, so confirm on a simulator or device.
- An MCP or IDE tool that drives a simulator, if one is connected.

Then open the images and look at them. Reading the JSX is not looking.

## 2. What to shoot

- The smallest phone you support (about 375 pt wide) and a large one, on both platforms if the app ships on both.
- Light and dark.
- The largest accessibility text size on the main screen.
- Each of the four states of the main data screen: loading, empty, error, content.
- Every screen of the primary task, start to finish, including one error and its recovery.
- The reference screens you chose, next to yours.

## 3. The rubric

Score each from 1 to 5 and write one line on why. Anything under 4 gets fixed before you finish.

| Test | Question |
| --- | --- |
| **Template test** | Would a designer recognise this as a template or a generated app within three seconds? Name any tell from `review-checklist.md` §2 you can see. |
| **Swap test** | Put a competitor's name and icon on it. Would anything feel wrong? If not, nothing here belongs to this product. |
| **Squint test** | Blur your eyes. Is there one clear focal point per screen, or an even grey field of same-weight cards? |
| **Five-second test** | From the first screen alone: what is this, and what do I do first? |
| **Brand test** | Do the colors and shapes agree with the app icon and brand? |
| **Thumb test** | Is the primary action reachable with one thumb, and big enough? |
| **Platform test** | Does each platform's screen look like it belongs there (headers, tabs, controls, icons)? |
| **Visual test** | Do empty states, onboarding and key moments have a real visual in one style? Do content cards have real images or designed fallbacks? |
| **Craft test** | Alignment, spacing steps, consistent radii, nothing truncated or clipped, no text under the notch or home indicator. |

## 4. The loop

1. Shoot the set in §2.
2. Score with §3. Write the scores and the single worst problem.
3. Fix that problem properly (often it is a direction or composition problem, not a pixel problem).
4. Shoot again. Repeat until no score is under 4, and at least twice in all.
5. Keep the final screenshots and mention or attach them in your output.

## 5. The ship gate

Before saying done, search for anything a user should never see, and review each hit:

```bash
SRC=src
grep -rnE "\[[A-Z][A-Za-z ]{2,40}\]" "$SRC" --include='*.tsx' --include='*.ts' --include='*.json'
grep -rniE "lorem|ipsum|TODO|FIXME|example\.com|john doe|jane doe|acme|company name" "$SRC" app.json app.config.* 2>/dev/null
```

Also check, by eye in the screenshots: every visible control works; nothing decorative looks tappable; store listing text, legal links and support contact are real; the app icon and splash are the real ones.

Anything you could not fill goes at the top of your reply as a list for the user, for example: "Still needed: the privacy policy URL; real listener photos."

## 6. When you cannot run the app

If no simulator, emulator, device or preview is available, say so plainly. Do not describe how the screen "looks". Give the user the shots to take (§2) and the rubric questions (§3) as a short checklist, and keep decisions that depend on seeing the result (exact sizes, crops, overlaps) conservative.
