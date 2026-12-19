# Device features, permissions, notifications and app lifecycle

Most of these need a real device and a development build: Expo Go cannot test custom native config, and simulators do not support everything (push on older simulators, camera, biometrics hardware, background fetch timing).

## Contents

- Permissions: DF-01 to DF-08
- Push and local notifications: DF-09 to DF-20
- App lifecycle and background work: DF-21 to DF-27
- Camera, location, sensors and other hardware: DF-28 to DF-35

## Permissions

### DF-01 Crash when requesting a permission on iOS
- **Cause:** Missing usage description (`NSCameraUsageDescription` and similar). iOS kills the app.
- **Fix:** Add the description through the library's config plugin options or `ios.infoPlist`, then rebuild.

### DF-02 Permission request does nothing on Android
- **Cause:** Permission missing from the manifest (`android.permissions`), or the user chose "Don't ask again" so the system returns denied without a dialog.
- **Fix:** Declare it, check `canAskAgain`, and offer a button to open settings (`Linking.openSettings()`).

### DF-03 Permission state assumed
- **Symptom:** Feature breaks after the user revokes permission in Settings, or after an OS update resets it.
- **Fix:** Check status every time before use, handle `denied`, `limited` (iOS photos) and approximate location.

### DF-04 Asking at launch
- **Symptom:** High denial rates, store review complaints.
- **Fix:** Ask in context, after explaining why.

### DF-05 Android 13+ notification permission
- **Symptom:** No notifications on new Android versions.
- **Fix:** Request `POST_NOTIFICATIONS` at runtime (the notifications library does this when you request permissions) after creating a channel.

### DF-06 Android 14+ photo and media changes
- **Symptom:** Only some photos visible, or permission errors.
- **Fix:** Handle partial media access and use the system photo picker where possible.

### DF-07 Background location rejected or not granted
- **Fix:** Request foreground first, then background with a clear reason; declare background modes and the right Android permission; expect strict store review.

### DF-08 Extra permissions added by libraries
- **Symptom:** Store rejection or user complaints about permissions the app does not use.
- **Fix:** Check the merged manifest after prebuild; block unwanted permissions with `android.blockedPermissions`.

## Push and local notifications

### DF-09 No push token
- **Cause:** Simulator or emulator without push support, missing `projectId` for `getExpoPushTokenAsync`, permissions denied, no Firebase config on Android (`google-services.json`), no APNs credentials.
- **Fix:** Test on a real device, pass `projectId` from config, configure FCM and APNs credentials in EAS.

### DF-10 Token stored once and never refreshed
- **Symptom:** Notifications stop for some users after reinstall or token rotation.
- **Fix:** Send the token to the server on every launch and on token change; remove it on logout.

### DF-11 Notifications not shown while the app is in the foreground
- **Cause:** No notification handler set.
- **Fix:** Call `setNotificationHandler` early (module scope at the app entry) with the desired behaviour.

### DF-12 Tapping a notification does nothing on cold start
- **Cause:** Response listener registered too late, or navigation attempted before the navigator mounts.
- **Fix:** Read the last notification response at startup (`useLastNotificationResponse` or `getLastNotificationResponseAsync`), then navigate once the router is ready.

### DF-13 Tap handled twice
- **Fix:** Track handled notification ids; one owner for navigation from notifications.

### DF-14 Android channel issues
- **Symptom:** No sound, no heads-up, importance ignored.
- **Cause:** No channel created, or channel settings changed after creation (Android ignores changes to an existing channel).
- **Fix:** Create channels at startup before showing notifications; use a new channel id to change importance.

### DF-15 Custom sound or icon missing
- **Fix:** Add them through the notifications config plugin (native asset, needs a rebuild); Android small icons must be white on transparent.

### DF-16 Data-only or background notifications not received
- **Cause:** iOS throttles background pushes, Android OEMs kill background processes, the app was force-quit (iOS does not deliver background pushes to force-quit apps).
- **Fix:** Do not depend on background delivery for critical data; sync on open.

### DF-17 Badge count wrong
- **Fix:** Set the badge from the server payload or reset it on open; Android launcher support varies.

### DF-18 Scheduled local notifications fire at the wrong time
- **Cause:** Time zone or DST handling, using a date trigger built in UTC, Android exact alarm limits.
- **Fix:** Use calendar triggers in local time where intended, and handle exact alarm permission on Android 12+.

### DF-19 Duplicate notifications
- **Cause:** Both the server and the app schedule them, or the app shows a local notification for a push that the OS already displayed.
- **Fix:** One source of truth.

### DF-20 Push receipts ignored
- **Symptom:** Server keeps sending to dead tokens; delivery issues unnoticed.
- **Fix:** Check push receipts and remove `DeviceNotRegistered` tokens.

## App lifecycle and background work

### DF-21 State lost after the OS kills the app in the background
- **Symptom:** User returns to the app and it restarts from the beginning, or a form is empty; on Android a camera or picker return loses the screen.
- **Fix:** Persist drafts, handle restoration, test with "Don't keep activities".

### DF-22 `AppState` handling bugs
- **Symptom:** Refresh on resume fires twice or never; iOS `inactive` treated like `background`.
- **Fix:** Track the previous state, treat `inactive` separately (control center, incoming call), and remove the subscription on cleanup.

### DF-23 Background tasks never run
- **Cause:** Not registered at module scope (`TaskManager.defineTask` must run at startup, outside components), missing background modes, OS scheduling limits, Expo Go limitations.
- **Fix:** Define tasks at the entry, configure background modes, test in a development build, and accept that the OS decides timing.

### DF-24 Long work killed in the background
- **Fix:** Finish quickly or use the platform's background processing APIs; never assume minutes of runtime.

### DF-25 Timers paused in the background
- **Symptom:** Countdowns wrong after resume.
- **Fix:** Store the target timestamp and recompute from the clock on resume.

### DF-26 Screen sleeps during long tasks
- **Fix:** Use `expo-keep-awake` only while needed and release it.

### DF-27 App opened from a share extension, widget or shortcut
- **Fix:** Handle the initial URL or intent like a deep link, including cold start.

## Camera, location, sensors and other hardware

### DF-28 Camera black screen
- **Cause:** Permission not granted, camera still held by a previous screen, rendered on an unfocused tab, simulator without a camera.
- **Fix:** Check permission, mount the camera only when focused, release on blur, test on device.

### DF-29 Camera or scanner callbacks fire repeatedly
- **Fix:** Debounce barcode scans and disable scanning after the first result.

### DF-30 Location never resolves or is inaccurate
- **Cause:** Location services off, timeout too short, high accuracy indoors, permission only approximate.
- **Fix:** Use last known position first, set timeouts and accuracy, handle approximate location.

### DF-31 Location watcher leaks battery
- **Fix:** Remove watchers on blur and background, use distance intervals.

### DF-32 Biometric auth inconsistencies
- **Cause:** No biometrics enrolled, device passcode fallback, Face ID usage description missing (iOS crash).
- **Fix:** Check hardware and enrollment, add `NSFaceIDUsageDescription`, provide a fallback.

### DF-33 Sensors and haptics unsupported
- **Fix:** Check availability (`isAvailableAsync`) before use.

### DF-34 Clipboard surprises
- **Symptom:** iOS shows a paste banner on every read; Android 13 shows a clipboard toast.
- **Fix:** Read the clipboard only on user action.

### DF-35 In-app purchases and subscriptions
- **Symptom:** Purchases not restored, duplicate entitlements, sandbox works and production does not.
- **Fix:** Verify receipts on a server, implement restore, finish transactions, and test with the stores' sandbox and real accounts.
