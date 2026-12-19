# Forms and input

## Contents

FM-01 to FM-14

### FM-01 Cursor jumps or characters dropped while typing
- **Cause:** Controlled input whose value is transformed or set asynchronously; heavy re-render on every keystroke; formatting on change.
- **Fix:** Keep input state local to the field, format on blur or with a mask library designed for React Native, and avoid async state between keystroke and `value`.

### FM-02 Input loses focus on every keystroke
- **Cause:** The input or its parent is a component defined inside render, or its `key` changes.
- **Fix:** See `react-rendering-state-hooks.md` RS-05 and RS-04.

### FM-03 Validation shows too early or never
- **Fix:** Validate on blur and on submit; show the error next to the field; clear it when fixed.

### FM-04 Submit with invalid or stale values
- **Cause:** Reading state from a stale closure (header button, debounced handler), or submitting before the last change is committed.
- **Fix:** Read values from the form library's state at submit time.

### FM-05 Double submit
- **Fix:** See `async-network-storage.md` AN-03.

### FM-06 Wrong keyboard
- **Fix:** `keyboardType` or `inputMode` (`email`, `numeric`, `decimal`, `tel`, `url`), and `returnKeyType`. Note that `numeric` on iOS has no minus sign or decimal point.

### FM-07 Autofill and password managers do nothing
- **Fix:** `autoComplete` and `textContentType` on username, password, one-time code and address fields; associated domains on iOS for password autofill.

### FM-08 Autocapitalize and autocorrect on emails and usernames
- **Fix:** `autoCapitalize="none"`, `autoCorrect={false}`, trim on submit.

### FM-09 Paste blocked or broken
- **Fix:** Never block paste; handle pasted one-time codes and formatted numbers.

### FM-10 `maxLength` and multiline quirks
- **Symptom:** Emoji counted as two characters, multiline input does not grow or scroll, Android `textAlignVertical`.
- **Fix:** Count graphemes where it matters, set `textAlignVertical="top"` on Android multiline inputs.

### FM-11 Form state lost
- **Symptom:** Navigating to a picker and back, or the OS killing the app, clears the form.
- **Fix:** Keep form state above screens that come and go, or persist drafts.

### FM-12 Pickers, switches and checkboxes not controlled
- **Fix:** Bind value and change handlers; handle Android picker dismissal.

### FM-13 Number inputs stored as strings
- **Fix:** Parse and validate on submit; keep the raw string for editing.

### FM-14 Form library integration
- **Symptom:** `react-hook-form` fields not registering on native.
- **Fix:** Use `Controller` (or the library's native adapter) with `onChangeText` and `onBlur`; there is no DOM `register`.
