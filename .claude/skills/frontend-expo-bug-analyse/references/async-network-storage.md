# Async, networking, offline and storage

Bugs here rarely crash in development on fast Wi-Fi. They show up on a train, on a slow Android phone, after an app update, or when two requests finish in the wrong order. Reproduce with a slowed or flaky network and with real persisted data.

## Contents

- Async and races: AN-01 to AN-10
- Networking: AN-11 to AN-24
- Data fetching libraries: AN-25 to AN-30
- Storage and persistence: ST-01 to ST-14

## Async and races

### AN-01 Out-of-order responses
- **Symptom:** Search shows results for an older query; switching tabs quickly shows the previous item's data.
- **Detect:** Fetch in an effect or handler with no abort and no check that the response still matches the current input.
- **Fix:** Abort the previous request with `AbortController`, ignore stale responses with a request id or an `ignore` flag, or use a data library keyed by the input.

### AN-02 Work continues after the screen is gone
- **Symptom:** State updates, navigation or toasts after the user left; a navigation call lands on the wrong screen.
- **Detect:** `await` followed by `setState`, `router.push` or `Alert.alert` with no check that the screen is still mounted or focused.
- **Fix:** Abort on cleanup; check focus before navigating after an await; move side effects into the data layer.

### AN-03 Double submit
- **Symptom:** Duplicate orders, messages or payments; two screens pushed.
- **Detect:** A submit or navigate handler with no in-flight guard; a button that stays enabled while pending.
- **Fix:** Disable the control while pending, guard with a ref, and send an idempotency key to the server for anything that costs money or creates records.

### AN-04 Unhandled promise rejection
- **Symptom:** A yellow "Possible unhandled promise rejection" warning in dev; in release the action silently does nothing, or the app crashes depending on the handler.
- **Detect:** Promises with no `await` inside `try`, no `.catch`, or `void someAsync()` in handlers.
- **Fix:** Handle the error at the place that can show a useful state, and report it. See `errors-crashes-observability.md` EC-04.

### AN-05 Sequential awaits that could be parallel (or the reverse)
- **Symptom:** Screen takes the sum of all request times; or parallel writes conflict.
- **Fix:** `Promise.all` for independent reads, sequential or transactional writes for dependent ones. Use `Promise.allSettled` when one failure should not drop the others.

### AN-06 Timers that outlive their purpose
- **Symptom:** Polling continues in the background, drains battery, or fires on a logged-out session.
- **Fix:** Clear timers on unmount, blur and logout; pause polling on `AppState` background; use the data library's `refetchInterval` with focus awareness.

### AN-07 Race between auth refresh and requests
- **Symptom:** A burst of 401s after the token expires, multiple refresh calls, random logouts.
- **Detect:** Each request refreshing on its own.
- **Fix:** One shared refresh promise that other requests wait on; retry the original request once; log out only when refresh fails.

### AN-08 Optimistic update without rollback
- **Symptom:** UI shows a change the server rejected; lists drift from the server.
- **Fix:** Keep the previous value, roll back on error, and refetch or invalidate on settle.

### AN-09 Debounce and throttle bugs
- **Symptom:** The last keystroke is lost, the debounced call uses stale values, a new debounce function is created every render.
- **Fix:** Create the debounced function once (ref or memo), flush on submit, and read the latest value through a ref.

### AN-10 JS thread blocked by synchronous work
- **Symptom:** Taps ignored, animations frozen while data is processed, Android ANR.
- **Detect:** Large `JSON.parse`, sorting or filtering thousands of items, crypto or image work in JS on the main JS thread.
- **Fix:** Move work to the server, paginate, chunk with `requestIdleCallback` or `InteractionManager`, or use a native module or worklet runtime for heavy work.

## Networking

### AN-11 Requests to `localhost` fail on device
- **Symptom:** Network request failed in the emulator or on a phone, works in the browser.
- **Cause:** `localhost` is the device itself. The Android emulator reaches the host at `10.0.2.2`.
- **Fix:** Use the machine's LAN IP or a tunnel, configured through env vars, never hard-coded.

### AN-12 Cleartext HTTP blocked
- **Symptom:** HTTP calls fail in release on Android or on iOS, work in dev.
- **Cause:** Android blocks cleartext by default from API 28; iOS App Transport Security blocks non-HTTPS.
- **Fix:** Use HTTPS. Only for local development, allow specific domains through config plugins, never globally in production.

### AN-13 `fetch` does not reject on HTTP errors
- **Symptom:** A 404 or 500 page is parsed as data; "JSON Parse error: Unexpected character: <".
- **Fix:** Check `response.ok` and the status before parsing; read the body as text when the content type is not JSON.

### AN-14 No timeout
- **Symptom:** Spinner forever on a bad network.
- **Cause:** `fetch` has no default timeout.
- **Fix:** `AbortSignal.timeout(ms)` or an `AbortController` with a timer, and a retry or error state.

### AN-15 Offline not handled
- **Symptom:** Blank screens, endless spinners or crashes in airplane mode; actions lost.
- **Detect:** No check of `@react-native-community/netinfo` or the data library's online manager; no cached data shown.
- **Fix:** Show cached data with a clear offline state; queue writes that must survive; wire the data library's `onlineManager` and `focusManager` to NetInfo and `AppState`. Do not rely on `isConnected` alone: `isInternetReachable` can be `null` at first and captive portals report connected.

### AN-16 Retry storms
- **Symptom:** Server overload or battery drain after an outage; repeated failing calls.
- **Fix:** Exponential backoff with jitter, a retry cap, no retry on 4xx except 408 and 429, and honour `Retry-After`.

### AN-17 API shape drift
- **Symptom:** Crash or blank fields after a backend release, often only in old app versions still in use.
- **Fix:** Validate responses at the boundary, treat unknown enum values safely, and remember that store builds and OTA updates live for months: the backend must stay compatible with old clients.

### AN-18 Large numbers and IDs lose precision
- **Symptom:** Wrong record opened, mismatched IDs.
- **Cause:** 64-bit integer IDs parsed as JS numbers.
- **Fix:** Send IDs as strings, or parse with a BigInt-aware reviver.

### AN-19 Uploads and downloads
- **Symptom:** Multipart upload fails on Android, file URI rejected, upload stops when the app is backgrounded.
- **Detect:** `content://` URIs passed where a `file://` path is needed; missing `name` and `type` in FormData; manually setting the multipart `Content-Type` header without the boundary.
- **Fix:** Use the `expo-file-system` upload APIs or a background-capable uploader, let fetch set the multipart boundary, and copy `content://` files to the cache first when a library needs a path.

### AN-20 Cookies and sessions differ by platform
- **Symptom:** Logged in on iOS, logged out on Android, or the session is lost on restart.
- **Fix:** Prefer token auth stored in secure storage; if cookies are required, test persistence on both platforms and with the WebView's cookie store.

### AN-21 WebSocket lifecycle
- **Symptom:** Messages stop after backgrounding, duplicate connections, reconnect loops.
- **Fix:** Close on background and reconnect on foreground with backoff, keep one connection in a shared module, and resubscribe after reconnect.

### AN-22 Certificate and TLS errors
- **Symptom:** Requests fail on older Android versions or in corporate networks.
- **Cause:** Old Android trust stores, missing intermediate certificates, or a proxy.
- **Fix:** Fix the server certificate chain; test on the minimum supported Android version.

### AN-23 GraphQL cache issues
- **Symptom:** Updates do not appear in lists, items merge into the wrong object.
- **Fix:** Return `id` and `__typename` on every entity, define type policies for paginated fields, and update or evict the cache after mutations.

### AN-24 Headers and encoding
- **Symptom:** Non-ASCII text corrupted, `Authorization` header dropped on redirect, query params broken.
- **Fix:** Use `URLSearchParams` and `encodeURIComponent`, avoid redirects for authenticated calls, and send UTF-8.

## Data fetching libraries

### AN-25 Query keys that miss a variable
- **Symptom:** Data from another user, filter or page shown.
- **Fix:** Include every input in the query key, and clear the cache on logout.

### AN-26 Query refetch storms
- **Symptom:** The same request fires on every focus, mount or render.
- **Fix:** Set a sensible `staleTime`, avoid creating `QueryClient` inside a component, and avoid unstable keys.

### AN-27 `QueryClient` or store recreated
- **Symptom:** Cache resets on every render or hot reload; data loads repeatedly.
- **Fix:** Create the client once at module scope or in `useState(() => new QueryClient())`.

### AN-28 Focus and online managers not wired on native
- **Symptom:** No refetch on app foreground or reconnect.
- **Fix:** Connect `focusManager` to `AppState` and `onlineManager` to NetInfo; on native, `refetchOnWindowFocus` does nothing by itself.

### AN-29 Infinite list pagination bugs
- **Symptom:** Duplicates, skipped pages, `onEndReached` firing many times or never.
- **Fix:** Cursor-based pagination, dedupe by id, guard with `hasNextPage && !isFetchingNextPage`, and check `onEndReachedThreshold`.

### AN-30 Mutations without invalidation
- **Symptom:** List does not show the new item until a restart.
- **Fix:** Invalidate or update the affected queries in `onSuccess` or `onSettled`.

## Storage and persistence

### ST-01 AsyncStorage values are strings
- **Symptom:** `"false"` treated as true, numbers concatenated, `[object Object]` stored.
- **Fix:** `JSON.stringify` on write, parse with validation on read, and handle `null`.

### ST-02 Reading storage synchronously in render
- **Symptom:** First render shows logged-out or default state, then flips.
- **Fix:** Gate the UI behind a hydration flag (keep the splash screen up) or use a synchronous store such as MMKV or `expo-sqlite/kv-store` where appropriate.

### ST-03 Persisted state from an older version
- **Symptom:** Crash or wrong behaviour only for upgraded users, never on fresh installs.
- **Detect:** Persisted store with no `version` and `migrate`; a renamed field.
- **Fix:** Version persisted data, write migrations, validate on read and fall back to defaults on failure. Test by installing the old build, creating data, then upgrading.

### ST-04 Secrets in plain storage
- **Symptom:** Tokens readable on rooted or jailbroken devices or in backups.
- **Fix:** `expo-secure-store` for tokens and keys. See `security-privacy.md` SE-03.

### ST-05 SecureStore limits and behaviour
- **Symptom:** Write fails for large values; values lost after reinstall on Android but kept on iOS; biometric-protected items unreadable after biometrics change.
- **Fix:** Keep values small (store a key and put large data elsewhere), do not rely on keychain survival across reinstall, and handle read failures by re-authenticating.

### ST-06 Concurrent writes
- **Symptom:** Lost updates when two writes race (read-modify-write).
- **Fix:** Serialize writes through one module or queue; use SQLite transactions.

### ST-07 SQLite migrations and threading
- **Symptom:** "no such column" after an update, database locked, slow queries on the JS thread.
- **Fix:** Track `PRAGMA user_version` and migrate on open, use transactions, add indexes, and use the async API for heavy queries.

### ST-08 Storage quota and size
- **Symptom:** Writes fail on Android with large AsyncStorage data; slow startup reading a huge blob.
- **Fix:** Do not store large datasets in AsyncStorage; use SQLite or files; persist only what is needed.

### ST-09 File system paths
- **Symptom:** Files missing after an update or restart on iOS; cached files deleted by the OS.
- **Cause:** Absolute paths stored (the iOS container path changes between installs and updates); files kept in the cache directory.
- **Fix:** Store relative names and rebuild paths from `Paths.document` or `documentDirectory`; keep important files out of the cache directory.

### ST-10 Logout does not clear everything
- **Symptom:** The next user sees the previous user's data.
- **Fix:** One logout routine that clears the query cache, stores, secure storage, persisted state, notifications tokens on the server and in-memory singletons.

### ST-11 Hydration overwrites newer state
- **Symptom:** A change made in the first second after launch disappears.
- **Fix:** Block writes or the UI until hydration finishes; merge rather than overwrite.

### ST-12 Serialization loses types
- **Symptom:** Dates become strings, `Map` and `Set` become `{}`, class instances lose methods after reload.
- **Fix:** Persist plain data and revive types explicitly on read.

### ST-13 Backup and restore surprises
- **Symptom:** On a new phone the app restores stale tokens or device-specific ids.
- **Fix:** Exclude device-bound keys from backup (Android `allowBackup` rules, iOS keychain accessibility "ThisDeviceOnly") and validate restored sessions.

### ST-14 Cache never invalidated
- **Symptom:** Old images, config or feature flags persist forever.
- **Fix:** Version caches, set expiry, and clear on app version change where content depends on it.
