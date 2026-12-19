# Security and privacy

Anything in the JS bundle or an OTA update can be read by anyone with the app. Treat the client as public, the device as possibly compromised, and every input (deep links, notifications, WebView messages, clipboard, API responses) as untrusted. Organized loosely by the OWASP MASVS control groups (storage, crypto, auth, network, platform, code, resilience, privacy).

## Contents

SE-01 to SE-18

### SE-01 Secrets in the bundle
- **Detect:** API keys, private tokens or signing secrets in source, `EXPO_PUBLIC_*` vars, `app.config` `extra`, or bundled JSON.
- **Cause:** `EXPO_PUBLIC_*` values and `extra` are visible in the app bundle and manifest by design.
- **Fix:** Keep secrets on the server; use API routes or a backend proxy; use keys designed to be public and restrict them (bundle id, referrer, scopes).

### SE-02 Secrets committed to the repository
- **Fix:** Rotate them, remove them from history, and use EAS environment variables or secret files.

### SE-03 Tokens in plain storage
- **Detect:** Access or refresh tokens in AsyncStorage, MMKV without encryption, or files.
- **Fix:** `expo-secure-store` (Keychain and Keystore-backed) for tokens; keep only short-lived tokens in memory.

### SE-04 Sensitive data in logs and crash reports
- **Detect:** `console.log` of responses, user data in breadcrumbs, request bodies in error reports.
- **Fix:** Strip logs in production, scrub PII in the crash reporter's `beforeSend`, and avoid logging tokens.

### SE-05 Insecure network
- **Fix:** HTTPS only, no global ATS or cleartext exceptions, validate certificates; consider certificate pinning only with a rotation plan.

### SE-06 Auth state trusted on the client
- **Symptom:** Hidden screens reachable by deep link; role checks only in the UI.
- **Fix:** Enforce authorization on the server; the client only hides UI.

### SE-07 WebView risks
- **Detect:** `originWhitelist={['*']}` with injected JS, `postMessage` handlers that trust any message, loading arbitrary URLs from params, file access enabled.
- **Fix:** Restrict origins, validate message origin and shape, never inject tokens into third-party pages, and disable file access where not needed.

### SE-08 Open redirects and URL handling
- **Fix:** Allow-list hosts before `Linking.openURL` or opening a WebView with a URL from input.

### SE-09 Deep links that act
- **Symptom:** A link can trigger a payment, delete or follow action, or prefill an OAuth flow.
- **Fix:** Links only navigate; actions require explicit user confirmation and server-side checks. Validate every param.

### SE-10 OAuth misconfiguration
- **Fix:** Use PKCE, exact redirect URIs, `state` checks, and system browser sessions (`expo-auth-session`), not embedded WebViews.

### SE-11 Screenshots and app switcher previews of sensitive screens
- **Fix:** Use `expo-screen-capture` to block capture on sensitive screens and hide content when the app goes to the background.

### SE-12 Clipboard leaks
- **Fix:** Do not copy secrets; clear sensitive clipboard content after use.

### SE-13 Keyboard caching and autofill
- **Fix:** `secureTextEntry` for passwords, correct `textContentType` and `autoComplete`, disable autocorrect on sensitive fields.

### SE-14 Biometrics used as a boolean gate only
- **Symptom:** Local auth bypassable on a rooted device.
- **Fix:** Bind biometrics to a keystore-protected secret (SecureStore with `requireAuthentication`) instead of trusting a `success: true` result alone for high-value actions.

### SE-15 Session not invalidated on logout
- **Fix:** Revoke tokens on the server, clear local storage, caches and push tokens. See `async-network-storage.md` ST-10.

### SE-16 Dependency vulnerabilities and supply chain
- **Fix:** Audit dependencies, pin versions with a lockfile, review new native packages, and avoid unmaintained libraries.

### SE-17 Untrusted data rendered as markup
- **Fix:** Sanitize HTML before rendering it in WebViews or HTML renderers; never `dangerouslySetInnerHTML` with user data on web.

### SE-18 Privacy declarations out of date
- **Symptom:** Store rejection or a privacy complaint.
- **Fix:** Keep the iOS privacy manifest and the store data-safety forms in sync with what the app and its SDKs collect; ask consent where required before analytics or tracking (App Tracking Transparency on iOS).
