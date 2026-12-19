# Navigation and deep links

Covers expo-router (file-based, built on React Navigation) and React Navigation directly. Check which one the app uses and its major version: APIs changed between React Navigation 6, 7 and 8 and between expo-router releases.

## Contents

- Navigation: NV-01 to NV-20
- Deep links and universal links: DL-01 to DL-12

## Navigation

### NV-01 Blank screen or "No routes found"
- **Symptom:** App opens to a white screen or the unmatched-route screen.
- **Detect:** Missing `app/index.tsx`, a layout that does not render `<Slot />` or a navigator, `(group)` folders with no index, a wrapper `View` without `flex: 1`.
- **Fix:** Make sure every layout renders its children, there is an index for the initial URL, and full-screen wrappers have `flex: 1`.

### NV-02 expo-router configuration errors
- **Symptom:** "First argument of require.context should be a string", "EXPO_ROUTER_APP_ROOT not defined", context modules not enabled.
- **Cause:** A custom `metro.config.js` or `babel.config.js` that drops Expo's defaults, or a stale cache.
- **Fix:** Extend `expo/metro-config`, keep `babel-preset-expo`, set `"main": "expo-router/entry"`, and clear the cache with `npx expo start -c`.

### NV-03 Navigating before the navigator is ready
- **Symptom:** "Attempted to navigate before mounting the Root Layout component", or the navigation call is ignored.
- **Detect:** `router.replace` in a root layout effect before `<Slot />` renders; navigating from a module or a notification handler at startup.
- **Fix:** Render the navigator first and redirect with `<Redirect />` or `Stack.Protected` (where available); for imperative navigation use the navigation container's ready state.

### NV-04 Auth redirect loops and flashes
- **Symptom:** Login screen flashes for logged-in users; infinite redirect between login and home; back button returns to login after signing in.
- **Detect:** Auth state read asynchronously with no loading state; redirects in several layouts; `push` instead of `replace` after login.
- **Fix:** Keep the splash screen until auth hydrates, guard routes in one place (protected routes or a single layout redirect), and `replace` after login and logout.

### NV-05 "The action 'NAVIGATE' was not handled by any navigator"
- **Symptom:** Dev warning; tap does nothing.
- **Cause:** Route name typo, a nested screen targeted without the nested syntax, or a screen that is conditionally not rendered (for example after an auth change).
- **Fix:** Use typed routes, nested navigation params, and let the auth state change the available screens instead of navigating manually right after it.

### NV-06 Params lost, wrong type or stale
- **Symptom:** Param is a string when a number was passed; undefined on a cold deep link; previous item's params shown.
- **Cause:** URL params are always strings (and arrays for repeated segments); complex objects do not survive serialization or deep links.
- **Fix:** Pass ids only, parse and validate params, and load the record from the cache or API by id.

### NV-07 Non-serializable params
- **Symptom:** "Non-serializable values were found in the navigation state"; state persistence and deep linking break.
- **Fix:** Pass ids, not functions or class instances. Send results back with `router.back()` plus a store, or with `navigate` to the previous route with params.

### NV-08 Screens remount on navigation
- **Symptom:** State resets, inputs clear, animations restart.
- **Cause:** Screen components created during render (inline `component={() => …}`), or a key that changes.
- **Fix:** Define screens at module scope and pass by reference.

### NV-09 Screens stay mounted
- **Symptom:** Data stale on return, videos or timers keep running in the background, duplicate listeners.
- **Fix:** Use focus effects (`useFocusEffect`), pause media on blur, and consider `unmountOnBlur`-style options or lazy tabs where appropriate. See `react-rendering-state-hooks.md` HK-08.

### NV-10 Back button does nothing or exits the app
- **Symptom:** Android hardware back closes the app from a nested screen; `router.back()` throws or does nothing on a cold-start deep link.
- **Cause:** No previous route in history.
- **Fix:** Check `router.canGoBack()` and fall back to `router.replace('/')`; set an initial route or anchor (`unstable_settings` in expo-router) so deep-linked screens have a parent.

### NV-11 BackHandler misuse on Android
- **Symptom:** Back closes a modal and the screen behind it; custom back logic runs on hidden screens.
- **Fix:** Register back handlers inside focus effects and return `true` only when handled; remove the subscription on blur.

### NV-12 Options not updating
- **Symptom:** Header title or button does not change.
- **Cause:** Options set on the wrong navigator in a nested tree, or `setOptions` called in render.
- **Fix:** Set options on the navigator that owns them (`<Stack.Screen options>` inside the screen in expo-router), and call `setOptions` in an effect.

### NV-13 Header buttons with stale state
- **Symptom:** Header "Save" button submits old form values.
- **Cause:** `headerRight` closure captured old state.
- **Fix:** Update options when the values change, or read the latest values from a ref or store.

### NV-14 Modals and nested navigators
- **Symptom:** Modal shows without a header or without a back button; navigating from a modal opens the screen behind it; tabs visible inside a modal.
- **Fix:** Put modals in the root stack with `presentation: 'modal'`, and navigate with the full path.

### NV-15 Tab bar and keyboard
- **Symptom:** Tab bar pushes up above the keyboard on Android, covering inputs.
- **Fix:** Use the tab option that hides the bar when the keyboard shows, and check `softwareKeyboardLayoutMode` in app config.

### NV-16 Gesture and swipe-back conflicts
- **Symptom:** Swipe-back triggers during a horizontal carousel or map pan; swipe-back disabled unexpectedly.
- **Fix:** Disable `gestureEnabled` only on screens that need it, or configure the inner gesture to block the outer one.

### NV-17 Navigation state persistence crashes
- **Symptom:** Crash on launch after an update that renamed routes.
- **Fix:** Version persisted navigation state and discard it on version change; only persist in development unless needed.

### NV-18 Typed routes out of date
- **Symptom:** TypeScript accepts a route that does not exist, or rejects one that does.
- **Fix:** Regenerate expo-router typed routes (run the dev server) or update the React Navigation param list.

### NV-19 Web URL and native route mismatch
- **Symptom:** Refreshing on web shows 404; a shared link opens on web but not native.
- **Fix:** Configure the web output and hosting rewrites; keep route names identical across platforms.

### NV-20 Native stack versus JS stack differences
- **Symptom:** Header behaviour or transitions differ after switching stack types; `headerLargeTitle` breaks with a custom scroll view.
- **Fix:** Use native stacks for native feel and pass the scroll view's content inset behaviour correctly (`contentInsetAdjustmentBehavior="automatic"` on iOS).

## Deep links and universal links

### DL-01 Custom scheme not registered
- **Symptom:** `myapp://…` opens nothing or the browser shows an error.
- **Detect:** `scheme` missing from app config, or changed without a rebuild.
- **Fix:** Set `scheme`, rebuild (it is native config), and test with `npx uri-scheme open` or the `adb` and `simctl` commands.

### DL-02 Link opens in Expo Go but not in the dev build (or the reverse)
- **Cause:** Expo Go uses `exp://` URLs; the dev build and release use your scheme.
- **Fix:** Build URLs with `Linking.createURL` and test in the build type that ships.

### DL-03 iOS universal links do not open the app
- **Symptom:** `https://` links open Safari.
- **Detect:** Missing `associatedDomains` (`applinks:example.com`), an AASA file not served at `/.well-known/apple-app-site-association` over HTTPS without redirects, wrong team ID or bundle ID, a link typed into Safari's address bar (does not trigger universal links).
- **Fix:** Fix the entitlement and the AASA file, rebuild, reinstall (Apple caches the file), and test by tapping a link from Notes or Messages.

### DL-04 Android App Links show a chooser or open the browser
- **Detect:** Missing `intentFilters` with `autoVerify`, `assetlinks.json` missing or with the wrong SHA-256 (for example the upload key instead of the Play app signing key).
- **Fix:** Use the Play Console signing fingerprint, serve `/.well-known/assetlinks.json`, rebuild, and check verification with `adb shell pm get-app-links <package>`.

### DL-05 Cold start versus warm start
- **Symptom:** Link works when the app is open but not when it was closed (or the reverse).
- **Cause:** The initial URL is read once at launch; listeners only catch later links.
- **Fix:** Let the router handle linking (expo-router and React Navigation linking config do both); if custom, handle both `getInitialURL` and the `url` event.

### DL-06 Linking config does not match the navigator tree
- **Symptom:** Link opens the home screen or the wrong tab.
- **Fix:** In React Navigation, mirror the nested navigator structure in `linking.config`; in expo-router, the file path is the URL, so check groups and dynamic segments.

### DL-07 Deep link behind auth
- **Symptom:** The target is lost after the user logs in.
- **Fix:** Store the intended URL, send the user to login, then redirect to the stored URL after auth.

### DL-08 Deep link to a screen without a parent
- **Symptom:** No back button or back exits the app.
- **Fix:** Set an initial route or anchor for the stack so the parent is inserted.

### DL-09 Untrusted link input
- **Symptom:** A link can open an internal admin screen, trigger an action, or pass script into a WebView.
- **Fix:** Treat every param as untrusted, validate it, never perform state-changing actions from a link without confirmation. See `security-privacy.md` SE-09.

### DL-10 Links handled twice
- **Symptom:** Two screens pushed for one tap.
- **Cause:** Router linking plus a manual `Linking` listener, or a notification handler that also navigates.
- **Fix:** One owner for each link source; dedupe by URL and timestamp.

### DL-11 Encoded characters
- **Symptom:** Params with spaces, `+`, `#` or non-ASCII characters arrive mangled.
- **Fix:** Encode when building URLs, decode once when reading.

### DL-12 Links from other apps and OAuth redirects
- **Symptom:** OAuth returns to the browser instead of the app, or the session is not completed.
- **Fix:** Use `expo-auth-session` or `expo-web-browser`'s auth session with a redirect URI built from your scheme, register the exact redirect URI with the provider, and call `WebBrowser.maybeCompleteAuthSession()` on web.
