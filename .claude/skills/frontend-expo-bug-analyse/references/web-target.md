# Web target (react-native-web, Expo web)

## Contents

WB-01 to WB-12

### WB-01 Native-only module imported on web
- **Symptom:** Web bundle fails or crashes with a missing native module.
- **Fix:** Use `.web.tsx` and `.native.tsx` files or `Platform.OS` guards around the import, and pick libraries with web support.

### WB-02 Browser-only globals on native
- **Symptom:** `window is not defined`, `document is not defined`, `localStorage` missing on native or during static rendering.
- **Fix:** Guard browser APIs and move them into web-only files.

### WB-03 Static rendering and hydration mismatches
- **Symptom:** Content flashes, "Hydration failed", different markup on server and client.
- **Cause:** `Date.now()`, random values, `Platform` or window size, or storage reads during render.
- **Fix:** Render the same output on server and client first, then update in an effect.

### WB-04 Styles that differ on web
- **Symptom:** Shadows, fonts, `position: 'fixed'` and scrolling behave differently.
- **Fix:** Check react-native-web support for each style; test web separately.

### WB-05 Text rendering rules relaxed on web
- **Symptom:** A bare string renders on web but crashes on native.
- **Fix:** See `react-rendering-state-hooks.md` RS-01; test native after web-first work.

### WB-06 Routing on refresh
- **Fix:** Configure hosting rewrites for single-page output or use static output per route; see `navigation-deep-links.md` NV-19.

### WB-07 Keyboard, focus and hover
- **Fix:** Support keyboard navigation, focus styles and hover states on web; use `Pressable` hover and focus states.

### WB-08 Accessibility mapping
- **Fix:** Use `role` and `aria-*` props, which map to both platforms.

### WB-09 Large web bundle
- **Fix:** Analyze with Expo Atlas, lazy-load routes, and avoid shipping native-only polyfills to web.

### WB-10 Environment variables and API routes
- **Fix:** `EXPO_PUBLIC_*` vars are public on web too; secrets belong in API routes or the backend.

### WB-11 Auth redirects on web
- **Fix:** Call `WebBrowser.maybeCompleteAuthSession()`; match redirect URIs for the web origin.

### WB-12 DOM components (`"use dom"`)
- **Symptom:** Props not updating, functions not callable, large WebView overhead.
- **Fix:** Pass serializable props and async functions as documented, and use DOM components only where native UI is not practical.
