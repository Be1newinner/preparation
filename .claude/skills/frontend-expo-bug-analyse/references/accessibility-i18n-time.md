# Accessibility, internationalization, dates and time zones

These bugs only appear for some users, so they are reported late and vaguely ("the date is wrong", "I can't use the app"). Reproduce by changing device settings: screen reader on, largest text, another language, RTL, another time zone.

## Contents

- Accessibility: AX-01 to AX-12
- Internationalization and RTL: IN-01 to IN-10
- Dates, time zones and numbers: DT-01 to DT-12

## Accessibility

### AX-01 Unlabeled controls
- **Symptom:** VoiceOver or TalkBack reads "button" or an icon name.
- **Fix:** `accessibilityLabel` (or `aria-label`) on icon-only controls, and `accessibilityRole` on custom pressables.

### AX-02 Wrong or missing state
- **Fix:** `accessibilityState` (`selected`, `checked`, `disabled`, `expanded`) on toggles, tabs and checkboxes.

### AX-03 Elements not grouped
- **Symptom:** Screen reader reads each fragment of a card separately.
- **Fix:** `accessible` on the container with a combined label.

### AX-04 Focus order wrong or trapped
- **Fix:** Logical view order; modals with `accessibilityViewIsModal` (iOS) and the content behind hidden (`importantForAccessibility="no-hide-descendants"` on Android).

### AX-05 Announcements missing
- **Symptom:** Errors or results appear silently.
- **Fix:** `AccessibilityInfo.announceForAccessibility`, live regions on Android.

### AX-06 Text does not scale or breaks layout
- **Fix:** Allow font scaling; avoid fixed heights; test at the largest size. See `platform-layout-keyboard.md` PL-19.

### AX-07 Touch targets too small
- **Fix:** 44 pt and 48 dp minimum with `hitSlop`.

### AX-08 Contrast and color-only meaning
- **Fix:** Meet contrast ratios in both themes, and pair color with text or icons.

### AX-09 Reduced motion ignored
- **Fix:** See `animation-gestures.md` AG-13.

### AX-10 Custom gestures with no alternative
- **Fix:** Provide buttons or `accessibilityActions` for swipe-only actions.

### AX-11 Images without alternatives
- **Fix:** Labels on meaningful images; decorative images hidden from the screen reader.

### AX-12 Forms not accessible
- **Fix:** Labels tied to inputs, errors announced, and focus moved to the first error. See `forms-input.md`.

## Internationalization and RTL

### IN-01 Hard-coded strings
- **Fix:** Move strings into the translation system; grep for literal text in JSX.

### IN-02 String concatenation for sentences
- **Symptom:** Grammar wrong in other languages.
- **Fix:** Use interpolation with whole-sentence keys.

### IN-03 Plurals
- **Symptom:** "1 items", or wrong forms in languages with several plural categories.
- **Fix:** Use ICU plural rules or `Intl.PluralRules`.

### IN-04 Text expansion
- **Symptom:** German or Finnish strings overflow buttons.
- **Fix:** Flexible layouts, `numberOfLines`, test with pseudo-localization.

### IN-05 RTL layout broken
- **Symptom:** Icons point the wrong way, padding on the wrong side, mixed-direction text garbled.
- **Fix:** Use `start` and `end` instead of `left` and `right`, flip directional icons, and test with `I18nManager.forceRTL` (needs an app reload) and the `expo-localization` RTL config.

### IN-06 RTL change needs a restart
- **Fix:** Reload the app after changing direction; tell the user.

### IN-07 Locale read once
- **Symptom:** Language does not follow a device change.
- **Fix:** Re-read locale on foreground (`getLocales()`), and support per-app language settings on Android 13+ and iOS.

### IN-08 Fonts missing glyphs
- **Symptom:** Boxes for some scripts (CJK, Arabic, Devanagari).
- **Fix:** Fall back to system fonts for scripts the brand font lacks.

### IN-09 Sorting and searching
- **Symptom:** Accented names sorted at the end, search misses diacritics.
- **Fix:** `Intl.Collator` and normalization (`normalize('NFD')`).

### IN-10 Translations out of sync
- **Symptom:** Missing keys show as raw keys in some languages.
- **Fix:** Fallback language, and a check in CI for missing keys.

## Dates, time zones and numbers

### DT-01 Off-by-one day
- **Symptom:** Birthday or due date shows one day earlier for users west of UTC.
- **Cause:** A date-only value (`2026-12-14`) parsed as UTC midnight and displayed in local time.
- **Fix:** Treat date-only values as calendar dates (a date library's plain date type), never as instants.

### DT-02 Non-ISO date strings
- **Symptom:** `Invalid Date` on one platform or engine.
- **Fix:** Use ISO 8601 with `T` and an offset; parse with a library for any other format.

### DT-03 Device time zone assumed equal to the event's
- **Fix:** Store instants in UTC with the event's time zone; display in the intended zone.

### DT-04 DST bugs
- **Symptom:** Reminders an hour off twice a year; "add 24 hours" lands on the wrong day.
- **Fix:** Add calendar days with a time-zone-aware library, not milliseconds.

### DT-05 Time zone changes while the app runs
- **Fix:** Recompute on foreground; do not cache formatted dates across sessions.

### DT-06 12- and 24-hour formats
- **Fix:** Format with `Intl.DateTimeFormat` and the user's locale; do not hard-code `hh:mm a`.

### DT-07 Week start and calendars
- **Fix:** Use locale data for the first day of the week; consider non-Gregorian calendars where needed.

### DT-08 Device clock wrong
- **Symptom:** Expiry checks fail, "posted in the future".
- **Fix:** Use server time for security and expiry decisions.

### DT-09 Number parsing and formatting
- **Symptom:** "1,5" parsed as 1 or NaN, wrong thousand separators, currency symbol in the wrong place.
- **Fix:** `Intl.NumberFormat` for display; parse locale-aware input carefully or use numeric keyboards with a fixed format.

### DT-10 Money as floating point
- **Symptom:** 0.1 + 0.2 errors in totals.
- **Fix:** Use integer minor units or a decimal library; format with `Intl.NumberFormat` and the currency code.

### DT-11 `Intl` gaps on an engine
- **Fix:** Check Hermes `Intl` support for the APIs used, and add Format.JS polyfills if needed.

### DT-12 Relative time and countdowns
- **Symptom:** "in 0 minutes", negative countdowns, stale "5 minutes ago".
- **Fix:** `Intl.RelativeTimeFormat`, clamp values, and refresh on an interval or on foreground.
