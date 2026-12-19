# Bug-hunting checklist and report format

Use this to audit a codebase or a diff for bugs before users find them. Read every changed file in full; a diff hunk hides the effect that it breaks.

## Contents

1. Input gathering
2. Risk surface map
3. Fast pass by area
4. Grep patterns
5. Verification
6. Pre-conclusion audit
7. Report format

## 1. Input gathering

```bash
base=$(git symbolic-ref --short refs/remotes/origin/HEAD | sed 's@^origin/@@')
git diff --stat "origin/$base"...HEAD
git diff "origin/$base"...HEAD
```

If the output is cut off, read each changed file on its own. List all files before starting. Also read `package.json`, app config and `eas.json` if they changed, because a one-line version bump can break more than a hundred lines of code.

## 2. Risk surface map

For each file, note which of these it touches:

- User input and forms
- Network requests, auth tokens, retries
- Storage and persisted state
- Navigation, params, deep links, notifications
- Effects, subscriptions, timers, `AppState`
- Lists and anything rendered many times
- Animations, gestures, worklets
- Native modules, permissions, config plugins, app config
- Platform branches (`Platform.OS`, `.ios.tsx`, `.android.tsx`, `.web.tsx`)
- Dates, money, numbers, locale
- Error handling and logging

## 3. Fast pass by area

| Area | Check | Reference |
| --- | --- | --- |
| Rendering | Falsy `&&`, strings outside `<Text>`, keys, components in render, mutation | `react-rendering-state-hooks.md` |
| Hooks | Missing or unstable dependencies, missing cleanup, async effects, stale closures, focus versus mount | `react-rendering-state-hooks.md` |
| Async | Out-of-order responses, unmount, double submit, unhandled rejections, timeouts | `async-network-storage.md` |
| Network | `response.ok`, offline, retries, API shape validation, auth refresh | `async-network-storage.md` |
| Storage | String values, migrations, secrets, logout clearing, hydration | `async-network-storage.md` |
| Navigation | Params typed and validated, auth redirects, back behaviour, navigating before ready | `navigation-deep-links.md` |
| Lists | Virtualization, recycling state, stable props, pagination guards | `lists-performance-memory.md` |
| Platform | Both platforms handled, safe areas, keyboard, shadows, fonts | `platform-layout-keyboard.md` |
| Animation | JS calls from worklets, layout props animated, gesture root, reduced motion | `animation-gestures.md` |
| Device | Usage descriptions, Android permissions, notification handler, cold start | `device-features-notifications.md` |
| Native | Does it need a rebuild? Runtime version bumped? Config plugin rather than native edit? | `native-build-updates.md` |
| A11y and i18n | Labels, roles, hard-coded strings, date-only parsing, `Intl` | `accessibility-i18n-time.md` |
| Security | Secrets in bundle, tokens in plain storage, logging PII, WebView, deep link actions | `security-privacy.md` |
| Errors | Swallowed errors, boundaries, reporting context | `errors-crashes-observability.md` |

## 4. Grep patterns

Each match is a lead, not a finding. Read the code before reporting.

```bash
# RS-01 leaked render: length/count/number before &&
rg -n --glob '*.{tsx,jsx}' '\{\s*[\w.?]+(\.length|[Cc]ount|[Tt]otal|[Nn]umber)\s*&&'

# RS-04 index or random keys
rg -n --glob '*.{tsx,jsx}' 'key=\{(index|i|idx|Math\.random\(\))'

# RS-10 setter called instead of passed
rg -n --glob '*.{tsx,jsx}' 'on[A-Z]\w*=\{set[A-Z]\w*\('

# HK-01 silenced dependency warnings
rg -n 'eslint-disable(-next-line)?\s+react-hooks/exhaustive-deps'

# HK-04 subscriptions to check for cleanup
rg -n '(addEventListener|addListener|subscribe|setInterval|watchPositionAsync|onAuthStateChanged)\('

# HK-05 async effect
rg -n 'useEffect\(\s*async'

# HK-15 removed listener APIs
rg -n '(AppState|Keyboard|Dimensions|Linking)\.remove(Event)?Listener'

# AN-13 fetch without ok check (inspect each)
rg -n 'await fetch\(' -A4 | rg -v 'ok|status'

# AN-11 localhost in app code
rg -n --glob '!**/node_modules/**' 'https?://(localhost|127\.0\.0\.1)'

# EC-05 swallowed errors
rg -n 'catch\s*(\(\w*\))?\s*\{\s*\}|\.catch\(\(\)\s*=>\s*(\{\s*\}|null|undefined)\)'

# SE-01 secrets in public env or source
rg -n 'EXPO_PUBLIC_\w*(SECRET|PRIVATE|TOKEN|PASSWORD)'
rg -n --glob '!**/node_modules/**' '(sk_live_|AKIA[0-9A-Z]{16}|-----BEGIN (RSA )?PRIVATE KEY)'

# SE-03 tokens in AsyncStorage
rg -n 'AsyncStorage\.setItem\([^)]*(token|Token|jwt|session)'

# SE-04 logging in app code
rg -n --glob '*.{ts,tsx}' 'console\.(log|info|debug)\('

# PL-29 deprecated core SafeAreaView
rg -n "SafeAreaView.*from 'react-native'"

# PL-20 Dimensions read at module scope
rg -n 'Dimensions\.get\('

# AG-03 JS calls in worklets (inspect for setState or navigation)
rg -n -A6 'useAnimatedStyle|useAnimatedReaction|\.onUpdate\(|\.onEnd\('

# DT-01 date-only strings parsed into Date
rg -n "new Date\(['\"]\d{4}-\d{2}-\d{2}['\"]\)"

# MA-03 dynamic require
rg -n 'require\(`|require\([a-zA-Z]'

# NV-03 navigation in root layout effects
rg -n -B2 -A4 'router\.(replace|push)\(' app/_layout.tsx

# NB-08 edits in generated native folders of a CNG project
git ls-files ios android | head
```

## 5. Verification

For each candidate:

1. Read the surrounding code and the callers.
2. Check whether it is already handled elsewhere (a boundary, a wrapper, a validator).
3. Check for an existing test of that scenario.
4. Write the trigger: the input, sequence, platform or setting that makes it happen.
5. For anything High or Critical, trace the full path from trigger to failure.
6. Drop it if you cannot name a trigger. Say "unverified" if you suspect but cannot prove it.

## 6. Pre-conclusion audit

Before giving findings, write down:

- Every file you read in full.
- Each area in the fast pass: issues found, or checked and clean.
- What you could not verify and why (no device, no backend, platform you cannot run).

## 7. Report format

Most severe first. Security and data loss before crashes, crashes before wrong behaviour, wrong behaviour before performance. Skip style and formatting.

```
[Severity] path/to/file.tsx:line  ID short title
Problem: what goes wrong, in one or two sentences.
Trigger: the input, steps, platform or setting that causes it.
Evidence: the code path, log or reproduction that shows it is real.
Fix: the concrete change.
```

End with:

```
Checked and clean: <areas>
Not verified: <areas and why>
```

If nothing significant was found, say so in one line. Do not pad the report with style notes or speculative issues.
