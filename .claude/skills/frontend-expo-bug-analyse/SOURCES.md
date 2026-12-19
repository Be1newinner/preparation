# Sources and credits

`frontend-expo-bug-analyse` combines the best published bug-finding, debugging and troubleshooting skills and guides from companies that build or maintain the React Native and Expo stack. Sources are ranked by how much they shaped this skill. All text is written fresh in our own words; no source file was copied. Error messages are quoted because they are what users search for.

Read on 14 December 2026. "How read" says whether the full source or only its listing or summary was available, so you can judge how much each one shaped the content.

## Ranked sources

| # | Source | Publisher | Link | License | How read |
| --- | --- | --- | --- | --- | --- |
| 1 | find-bugs skill | Sentry | [github.com/getsentry/skills](https://github.com/getsentry/skills) ([listing](https://mcpservers.org/agent-skills/sentry/skills/find-bugs)) | Apache-2.0 | Full workflow |
| 2 | systematic-debugging skill | Jesse Vincent, obra/superpowers (adapted by Nous Research) | [Hermes adaptation](https://raw.githubusercontent.com/NousResearch/hermes-agent/main/skills/software-development/systematic-debugging/SKILL.md), original in obra/superpowers | MIT | Full text of the adaptation |
| 3 | Debugging and reliability guides | Expo | [Runtime issues](https://docs.expo.dev/debugging/runtime-issues/), [Reduce app crashes](https://expo.dev/articles/app-performance-and-reliability/reduce-app-crashes), [Build troubleshooting](https://docs.expo.dev/build-reference/troubleshooting/), [Debug EAS Update](https://docs.expo.dev/eas-update/debug/) | Expo documentation | Full pages |
| 4 | Expo skills (eas-update, eas-update-insights, expo-upgrade, expo-router, expo-data-fetching, expo-module) | Expo | [github.com/expo/skills](https://github.com/expo/skills) | MIT | README and skill scopes |
| 5 | react-native-best-practices, upgrading-react-native, testing-react-native-apps | Callstack | [github.com/callstackincubator/agent-skills](https://github.com/callstackincubator/agent-skills) | MIT | Index and scopes |
| 6 | react-native-skills | Vercel | [github.com/vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) ([rule index](https://deepwiki.com/vercel-labs/agent-skills/7-react-native-skills-skill)) | MIT | Rule index |
| 7 | Reanimated troubleshooting and react-native-best-practices | Software Mansion | [Reanimated troubleshooting](https://docs.swmansion.com/react-native-reanimated/docs/guides/troubleshooting), [github.com/software-mansion-labs/skills](https://github.com/software-mansion-labs/skills) | MIT | Full troubleshooting page |
| 8 | Troubleshooting guides | React Navigation and Expo Router | [React Navigation 8 troubleshooting](https://react-navigation-docs.netlify.app/docs/8.x/troubleshooting), [Expo Router troubleshooting](https://docs.expo.dev/router/reference/troubleshooting/) | Project documentation | Full pages |
| 9 | pr-review-toolkit (silent-failure-hunter, code-reviewer) and the code-review plugin | Anthropic | [claude.com/marketplace/plugins/pr-review-toolkit](https://claude.com/marketplace/plugins/pr-review-toolkit) | Not stated on the page; ideas only | Listing |
| 10 | sentry-javascript-bugs skill | Sentry | [Tessl listing](https://tessl.io/registry/skills/github/getsentry/sentry/sentry-javascript-bugs/review), in the getsentry/sentry repository | Not confirmed; ideas only | Summary and reference list |
| 11 | sentry-react-native-sdk skill | Sentry | [skills.sh listing](https://skills.sh/getsentry/sentry-for-ai/sentry-react-native-sdk) | Not stated on the page; ideas only | Listing |
| 12 | expo-react-native-debugging skill (community, used as a cross-check) | itsoltech | [skills.sh listing](https://www.skills.sh/itsoltech/agents/expo-react-native-debugging) | Not stated; ideas only | Listing |

Foundations referenced throughout: [OWASP MASVS](https://devguide.owasp.org/03-requirements/06-mas) for the security groups, the React documentation on effects and the Rules of React, the FlashList documentation on recycling, and Apple and Android platform documentation for permissions, app links and background limits.

## What came from each

1. **Sentry, find-bugs:** reading the complete diff before judging, mapping each file's risk surface, a checklist applied to every file, verifying each candidate against surrounding code and existing tests, the pre-conclusion audit (files read, checks run, what could not be verified), severity-ordered `file:line` findings with evidence and a fix, and "if you find nothing significant, say so".
2. **obra/superpowers, systematic-debugging:** the iron rule of no fix without a root cause, a fast deterministic reproduction before theorising, the four phases (investigate, compare with working code, test ranked falsifiable hypotheses one variable at a time, fix with a regression test), and the rule that three failed fixes mean the model is wrong.
3. **Expo debugging guides:** isolating code back to a known-good state, native logs with `adb logcat` and Console, running production JS locally with `--no-dev --minify`, local release builds, the dev-versus-production and JS-versus-native split, reading the first failed build phase, `[stderr]` not meaning error, `expo export` to catch bundling errors, environment parity, the crash taxonomy (JS exceptions, native crashes, ANRs, memory kills, upgrade-path and stale-state failures, incompatible updates, reporting blind spots), what error boundaries do not catch, source maps per bundle and update, prioritising by affected users, and the EAS Update channel, branch and runtime-version checklist with republish as rollback.
4. **Expo skills:** the boundaries this skill splits bugs along (updates, upgrades, routing, data fetching, native modules, development builds) and the habit of checking pinned versions before recommending version-specific fixes.
5. **Callstack:** measure, change one thing, re-measure on a release build; frame rate and time to interactive as the two numbers users feel; memory and startup as first-class bug classes; upgrade hygiene.
6. **Vercel, react-native-skills:** the two crash rules ranked above all performance work (falsy `&&` and strings outside `<Text>`), list rules (virtualize, stable props, item types, recycling), animating transform and opacity only, native navigators, `onLayout` over `measure()`, and React Compiler notes such as `.get()` and `.set()` on shared values.
7. **Software Mansion:** the Reanimated and Worklets initialization and version-mismatch errors, duplicate-package detection with `yarn why` and `npm ls`, never calling JS functions directly from UI-thread callbacks, and the move from `runOnJS` to `scheduleOnRN`.
8. **React Navigation and Expo Router:** the troubleshooting entries for unresolved modules, unlinked native dependencies, non-serializable params, invalid hook calls in options, navigating outside the container, unhandled actions, options set on the wrong navigator, deep-link setup, `goBack` with no history, screens remounting from components created in render, and the Expo Router configuration errors.
9. **Anthropic, pr-review-toolkit and code-review:** hunting silent failures (empty catches, fallbacks that hide errors) as their own bug class, and reporting only findings you are confident in.
10. **Sentry, sentry-javascript-bugs:** organising checks by real production bug classes (null access on API data, unchecked response status and empty bodies, lifecycle errors, unclamped ranges), and tracing the code path before reporting a high-confidence finding.
11. **Sentry, sentry-react-native-sdk:** native crashes, ANRs and app hangs as signals that need native-level reporting, not just JS error capture.
12. **itsoltech, expo-react-native-debugging:** used only to cross-check coverage: recording runtime version and update channel in the report, and not relying on Expo Go or Metro for release, EAS or OTA issues.

## Where the sources disagreed

- **Logging while debugging.** Expo's guide accepts `console.log` as a quick probe; Sentry's and Callstack's material warns against shipping it. This skill uses logs freely while reproducing and requires them gone (or guarded and scrubbed) before shipping.
- **Defensive coding.** Null-guarding everywhere stops crashes, but Expo's crash guide and Anthropic's silent-failure hunter both warn that catching and continuing hides real failures. This skill validates data at the boundary and handles failures on purpose, instead of sprinkling `?.` and empty catches.
- **Memoization.** Vercel's rules lean towards memoizing list items and callbacks; Callstack says not to memoize speculatively. This skill memoizes where the profiler shows a cost, and always in list rows.
