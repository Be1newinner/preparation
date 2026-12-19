# Errors, crashes and observability

A crash you cannot read is a crash you cannot fix. Before debugging production issues, make sure reports arrive symbolicated and tagged with the build and the update that was running.

## Contents

- Catching errors: EC-01 to EC-08
- Crash reporting: EC-09 to EC-16
- Prioritizing and verifying: EC-17 to EC-20

## Catching errors

### EC-01 No error boundary
- **Symptom:** One broken component takes down the whole app (white screen in release).
- **Fix:** A root boundary plus boundaries around risky sections (feeds, embeds, screens). expo-router supports an `ErrorBoundary` export per route.

### EC-02 Expecting boundaries to catch everything
- **Cause:** Error boundaries catch render and lifecycle errors only. They do not catch event handlers, async code, timers, native crashes, hangs or memory kills.
- **Fix:** Handle errors in handlers and async code explicitly, and rely on the crash reporter for the rest.

### EC-03 Boundary with no recovery
- **Symptom:** Fallback screen with no way out.
- **Fix:** Offer retry (reset the boundary) and a way home; report the error.

### EC-04 Unhandled promise rejections
- **Symptom:** Dev warning only; production silently drops the action.
- **Fix:** `try`/`catch` around awaits in handlers, and make sure the crash reporter captures unhandled rejections.

### EC-05 Swallowed errors
- **Detect:** Empty `catch`, `.catch(() => {})`, `catch (e) { console.log(e) }`, returning `null` or default data on any error, optional chaining hiding missing data.
- **Fix:** Show a user-facing state, report the error, and rethrow if the caller should know. A silent failure is worse than a crash because nobody hears about it.

### EC-06 Broad catches that hide different failures
- **Fix:** Distinguish network, auth, validation and unexpected errors; only handle what you can recover from.

### EC-07 Global error handler overwritten
- **Symptom:** Crash reporter stops receiving JS errors after another library sets `ErrorUtils.setGlobalHandler`.
- **Fix:** Chain to the previous handler; initialize the crash reporter early.

### EC-08 Errors in top-level module code
- **Symptom:** Crash before any React code runs; no boundary can catch it.
- **Fix:** Keep module scope free of risky work; initialize inside functions called from the app.

## Crash reporting

### EC-09 Unsymbolicated stacks
- **Fix:** Upload source maps for every build and every OTA update (Sentry's Expo integration, EAS build `uploadSourceMaps`), dSYMs for iOS and mapping files for Android.

### EC-10 Wrong source map
- **Symptom:** Stack points to unrelated lines.
- **Fix:** Match release, dist and update id exactly between the bundle and the map.

### EC-11 Missing context
- **Fix:** Tag route, user id (hashed), app version, build number, `updateId`, runtime version, channel; add breadcrumbs for navigation and network; scrub PII.

### EC-12 Native crashes not captured
- **Fix:** Use a reporter with native crash handlers on both platforms (Sentry, Crashlytics, BugSnag; EAS Observe for some native crash types) and test in a release build.

### EC-13 ANRs and hangs not visible
- **Fix:** Check Play Console vitals for ANRs and Xcode Organizer for hangs; enable app hang tracking in the reporter.

### EC-14 Memory kills not visible
- **Fix:** Look for jetsam reports on iOS and OOM in Android vitals; they rarely appear as crashes.

### EC-15 Reports only sent on next launch
- **Symptom:** A quiet dashboard during an outage.
- **Fix:** Know that native crashes are usually sent on the next launch; users who never reopen never report.

### EC-16 Test the pipeline
- **Fix:** Throw a deliberate error in a release build and confirm it arrives readable and tagged with the right release and update.

## Prioritizing and verifying

### EC-17 Prioritize by impact
- **Fix:** Rank by users affected and blocked tasks, not raw event count; track crash-free users and sessions.

### EC-18 Separate new from old
- **Fix:** Watch new issues per release or update; an old high-volume crash can hide a new regression.

### EC-19 Ship safely
- **Fix:** Staged rollouts for store builds and gradual rollouts for updates; plan a rollback (republish a good update, or ship a fixed build).

### EC-20 Verify the fix with data
- **Fix:** Compare the same crash group in the fixed release over a set window, with the success threshold chosen before looking.
