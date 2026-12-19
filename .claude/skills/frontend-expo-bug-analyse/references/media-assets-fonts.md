# Images, media, assets, fonts and splash screen

## Contents

- Images: MA-01 to MA-07
- Fonts: MA-08 to MA-11
- Splash screen and app icon: MA-12 to MA-14
- Audio, video and other assets: MA-15 to MA-20

## Images

### MA-01 Remote image does not show
- **Detect:** No width and height (remote images need a size), `http://` blocked by ATS or cleartext rules, wrong `uri` key, a URL that needs auth headers, a redirect, or an unsupported format (SVG through `Image`, some WebP or AVIF on old OS versions).
- **Fix:** Give a size or `aspectRatio`, use HTTPS, pass headers through the image library's source object, use `react-native-svg` or `expo-image` for supported formats.

### MA-02 Image flicker and reload
- **Symptom:** Images blink on re-render or in lists.
- **Cause:** A new `source` object every render, cache disabled, a changing URL (signed URLs with new tokens).
- **Fix:** Use `expo-image` with `cachePolicy`, stable source objects, `recyclingKey` in recycled lists, and a placeholder or blurhash.

### MA-03 Local image missing in release
- **Symptom:** Image shows in dev, missing in the store build or after an OTA update.
- **Cause:** Dynamic `require` paths (Metro needs static strings), assets not included in the update, case-sensitive file names (works on macOS, fails in the Linux build).
- **Fix:** Use static `require('./img.png')` maps, match file name case exactly, check the update's asset list.

### MA-04 Large images use too much memory
- **Fix:** See `lists-performance-memory.md` PM-22.

### MA-05 Images from the camera roll or picker
- **Symptom:** Upload rotated, HEIC not supported by the server, huge file sizes, `ph://` or `content://` URIs not readable by other libraries.
- **Fix:** Use `expo-image-picker` options (quality, allowed formats), convert or resize with `expo-image-manipulator`, and respect EXIF orientation.

### MA-06 Tinting and SVG colors
- **Symptom:** Icon color ignored.
- **Fix:** `tintColor` works on single-color images; SVG needs `fill="currentColor"` with a `color` prop or a transformer config.

### MA-07 `react-native-svg` transformer missing
- **Symptom:** "Unable to resolve module" or a red screen when importing `.svg`.
- **Fix:** Configure the SVG transformer in `metro.config.js` (extending Expo's config) and add `svg` to source extensions.

## Fonts

### MA-08 Font not loaded before use
- **Symptom:** "fontFamily is not a system font and has not been loaded", fallback font flashes.
- **Fix:** Load fonts with the `expo-font` config plugin (embedded at build time) or `useFonts` and keep the splash screen until loaded.

### MA-09 Wrong weight or style on Android
- **Cause:** Using `fontWeight` with a custom family that has one file per weight.
- **Fix:** Reference each weight's family name, or define the family with weights through the config plugin where supported.

### MA-10 Family name mismatch on iOS
- **Symptom:** Works on Android, falls back on iOS.
- **Cause:** iOS uses the PostScript name inside the font file, not the file name, for embedded fonts.
- **Fix:** Use the name the plugin registers, or check the font's PostScript name.

### MA-11 Icon font squares
- **Symptom:** Icons render as boxes or question marks.
- **Fix:** Make sure `@expo/vector-icons` fonts load (they load on demand; preload for the first screen) and the glyph name exists in that icon set version.

## Splash screen and app icon

### MA-12 Stuck on the splash screen
- **Cause:** `SplashScreen.preventAutoHideAsync()` called and `hideAsync()` never reached (an awaited promise that never settles, an error during init, fonts failing), or a crash before the first render in release.
- **Fix:** Hide in `finally` after init, add a timeout fallback, catch init errors and show an error screen; check the native log for a pre-render crash.

### MA-13 Splash screen flashes white or shows the wrong image
- **Fix:** Configure the splash through the `expo-splash-screen` plugin (native config, needs a rebuild), set background colors for light and dark, and keep the root view's background matching.

### MA-14 App icon or splash not updated
- **Cause:** Native assets are generated at build time; OTA updates cannot change them; iOS caches icons.
- **Fix:** Rebuild; reinstall on the device to clear caches.

## Audio, video and other assets

### MA-15 Audio stops in the background or when the screen locks
- **Fix:** Configure the audio mode (`staysActiveInBackground`, `playsInSilentMode`) and the `UIBackgroundModes` audio entry through the plugin; rebuild.

### MA-16 Silent switch on iOS mutes playback
- **Fix:** Set `playsInSilentMode` for media that should play.

### MA-17 Video keeps playing on blur or leaks memory
- **Fix:** Pause on blur and release the player on unmount (`expo-video` player lifecycle).

### MA-18 Recording permission or format issues
- **Fix:** Request microphone permission with a usage description; pick formats supported on both platforms.

### MA-19 Large bundled assets
- **Symptom:** Slow install, OTA updates fail with "Failed to load all assets".
- **Fix:** Host large media remotely, compress assets, and keep OTA updates small.

### MA-20 JSON or data files imported as code
- **Symptom:** Slow startup or build OOM.
- **Fix:** Load large data from files or the network instead of `import`.
