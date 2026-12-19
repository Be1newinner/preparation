# Review checklist

Use this to review a screen you just built or to audit an existing app. Findings go in `file:line - problem → fix` form, grouped by file, most severe first. Name the tell when one applies. Skip explanations unless the fix is not obvious.

## Contents

1. Fast pass (every screen)
2. The 25 tells of generic, generated mobile UI
3. Grep checks
4. Things only a running app shows
5. Output format

## 1. Fast pass (every screen)

**Task**
- [ ] The primary task is visible without scrolling on a small phone, and takes as few taps as possible.
- [ ] Every enabled control does what it says.

**Platform**
- [ ] Title from the navigation header; back-swipe works; no hand-rolled header.
- [ ] Platform tab bar, sheets, menus and controls; nothing from the other platform's idiom.
- [ ] Nothing under the notch, Dynamic Island or home indicator; no hardcoded top margin.
- [ ] The focused input and the primary action stay visible with the keyboard open.

**System**
- [ ] No hardcoded colors, font sizes or spacing in the screen; values come from tokens.
- [ ] Spacing has distinct steps (row < group < section) and one consistent edge padding.
- [ ] Corners, shadows, icon family and accent are consistent with other screens.
- [ ] Dark mode looks intentional, not inverted or half-broken.

**Touch and motion**
- [ ] Every tappable element has pressed feedback and a 44 × 44 pt (48 dp) target.
- [ ] Motion passed the frequency gate; nothing routine slides, staggers or replays.
- [ ] Animations use transform/opacity on the UI thread; reduced motion is handled.
- [ ] Haptics, if any, fire once, in sync, alongside a visual.

**Accessibility and content**
- [ ] Works at the largest text size; nothing important truncated or unreachable.
- [ ] Contrast passes in light and dark mode; color is never the only signal.
- [ ] Icon-only buttons are labeled; custom controls have role and state.
- [ ] Loading, error, empty and content states all exist and look designed.
- [ ] Buttons name their action; errors explain the fix; no invented data or filler copy.

**Performance**
- [ ] Long lists are virtualized with cheap rows; images use `expo-image` with sizes.
- [ ] No `setState` per frame in scroll or gesture handlers.

## 2. The 25 tells of generic, generated mobile UI

These are review prompts, not blanket bans. A card, a gradient or a custom font is fine when the brief calls for it. Flag a tell when it hurts the task, readability, or platform behavior, or appears only because it is the default.

| # | Tell | What you see | Instead |
| --- | --- | --- | --- |
| 1 | The web modal | A custom centered dialog for picking or composing, ignoring the keyboard and platform dismissal | A native sheet with detents, or a menu; native alerts only for consequential confirmations |
| 2 | The X-button sheet | A sheet closable only by a corner "X", no grabber or swipe | Native sheet, swipe down to dismiss, Cancel/Done in the header |
| 3 | Emoji icons | 🔥 ⚙️ ✨ as tab, button or empty-state icons | SF Symbols on iOS, Material Symbols on Android |
| 4 | The gradient hero | A decorative purple/blue gradient intro pushing the task below the fold | Lead with useful content; keep a hero only where it serves the experience |
| 5 | The floating pill tab bar | A custom rounded, shadowed tab bar hovering over the home indicator | The platform tab bar |
| 6 | One font everywhere | A downloaded font (often Inter) replacing the system font, missing weights or Dynamic Type | System font by default; a brand font only when chosen deliberately and loaded per weight |
| 7 | Everything's a card | Every row and section in its own white, rounded, shadowed box; cards inside cards | Grouped lists; group with background and hairlines |
| 8 | Shadowboxing | Heavy shadows doing hierarchy's job on white-on-white | Two or three token elevations; hierarchy from type and grouping |
| 9 | Wireframe borders | A 1 px grey border around every container | Spacing and surface contrast; hairlines only as separators |
| 10 | Alert confirmations | Alerts for success, for routine undoable actions, or for field errors | Update the UI on success; undo for reversible actions; inline field errors |
| 11 | The hand-rolled header | `headerShown: false` plus a text title and custom back button | Configure the native header |
| 12 | 16 everything | The same padding on every axis at every level | A spacing scale with distinct steps |
| 13 | The squish reflex | `scale: 0.96` on every touchable, list rows included, or `TouchableOpacity` flashes | Buttons scale or dim; rows highlight; `Pressable` with per-role feedback |
| 14 | The grand entrance | Staggered fade-ins on every list and screen, on every visit | Entrances only for rare or first-time moments |
| 15 | The onboarding carousel | Promotional slides delaying the first useful screen | Start with useful content; onboarding only for required setup |
| 16 | Cross-platform costume | iOS chrome on Android or Material chrome on iOS | Each platform's own idiom, or a documented neutral design |
| 17 | Safe-area collision | Content under the notch or home indicator, or patched with `marginTop: 50` | Header, tab bar, automatic content insets, safe-area insets |
| 18 | Dark-mode amnesia | Hardcoded `#fff`, `#000` and greys that break when the theme flips | Semantic colors; brand colors as light/dark pairs |
| 19 | The spinner blink | Full-screen spinner between states; "No items" flashing before the first load | Four designed states; keep stale content while refreshing |
| 20 | Keyboard blindness | Input or submit button hidden by the keyboard; buttons needing two taps | Keyboard controller, `keyboardShouldPersistTaps="handled"` |
| 21 | The calm-app look | Lavender or pale wash, indigo accent, a glowing orb or blob where content should be | A palette and image taken from the product, its icon and its subject |
| 22 | Icon tile grid | Features as small icons in tinted rounded squares, all the same weight | Rank them; give the main one real space and real content |
| 23 | Brand mismatch | App icon in one color family, the app in another | Derive the palette from the icon and brand |
| 24 | Fake controls | Chips or buttons that look tappable but do nothing, in a mock-up or an unfinished screen | Make them work, or make them plainly static |
| 25 | Shipped placeholder | `[price]`, `TODO`, "Lorem" or a fake name visible in the app or store listing | Fill it, or list it for the user and keep it out of the build (`visual-review.md` §5) |

Bonus tells from web-first skills that also apply on mobile: AI marketing copy ("Elevate", "Seamless"), invented metrics and testimonials, generic placeholder names ("John Doe", "Acme"), all-caps labels above every heading, numbered markers on content that is not a sequence.

## 3. Grep checks

Set `SRC` to the app source folder and `THEME` to the theme folder, run from the repo root. Hits are candidates to review, not proven defects.

```bash
SRC=src; THEME=src/theme

# Hardcoded colors outside the theme  -> #18 dark-mode amnesia
grep -rnE "#[0-9a-fA-F]{3,8}\b|rgba?\(" "$SRC" --include='*.tsx' | grep -v "^$THEME/"

# Raw font sizes / families outside the theme  -> #6
grep -rnE "fontSize:|fontFamily:" "$SRC" --include='*.tsx' | grep -v "^$THEME/"

# Legacy touchables  -> #13
grep -rnE "TouchableOpacity|TouchableHighlight|TouchableWithoutFeedback" "$SRC" --include='*.tsx'

# RN Modal used for pickers or composing  -> #1
grep -rn "<Modal" "$SRC" --include='*.tsx'

# Alerts  -> #10
grep -rn "Alert.alert" "$SRC" --include='*.tsx'

# Rebuilt headers and tab bars  -> #11, #5
grep -rnE "headerShown:\s*false|tabBarStyle" "$SRC" --include='*.tsx'

# Gradients  -> #4
grep -rnE "LinearGradient|experimental_backgroundImage" "$SRC" --include='*.tsx'

# Hand-patched safe areas  -> #17
grep -rnE "marginTop:\s*(4[0-9]|5[0-9]|6[0-9])|paddingTop:\s*(4[0-9]|5[0-9]|6[0-9])" "$SRC" --include='*.tsx'

# Motion red flags
grep -rnE "PanResponder|runOnJS|Easing\.in\(|useNativeDriver" "$SRC" --include='*.tsx'

# Scaling disabled
grep -rn "allowFontScaling={false}" "$SRC" --include='*.tsx'

# Lists that are not virtualized
grep -rnE "<ScrollView" -A6 "$SRC" --include='*.tsx' | grep -E "\.map\("

# Emoji used as glyphs  -> #3 (needs ripgrep)
rg -n "[\p{Emoji_Presentation}\x{FE0F}]" "$SRC" -g '*.tsx'
```

## 4. Things only a running app shows

Screenshots and code cannot verify these; say so if you could not run the app:

- How it looks: screenshots scored with the rubric in `visual-review.md`. Code review alone cannot tell you a screen looks generic.
- Visual-only tells: #2, #7, #9, #15, #16 (check both platforms), #17.
- Behavioral tells: #14 (leave and re-enter a screen), #19 (watch the first load and a refresh), #20 (open the keyboard).
- Gesture feel: flick, interrupt mid-animation, reverse direction, on a slow Android device in a release build.
- VoiceOver / TalkBack order and labels; largest text size; dark mode; reduced motion; airplane mode.

## 5. Output format

```text
## src/screens/home/home-screen.tsx

src/screens/home/home-screen.tsx:42 - icon-only button has no accessibilityLabel → add "Open settings"
src/screens/home/home-screen.tsx:57 - #7 everything's a card: each transaction in its own shadowed card → grouped list with separators
src/screens/home/home-screen.tsx:88 - staggered FadeInDown on every row (#14) → remove; routine screens just appear

## src/components/button.tsx

✓ pass
```
