# WCAG 2.2 level A and AA checklist

The 55 success criteria at levels A and AA in WCAG 2.2, grouped by principle, each with a quick way to test it. **New in 2.2** marks criteria added in 2.2. Criterion 4.1.1 Parsing was removed in 2.2 and is not checked.

Test method key: **Auto** = a scanner catches many failures; **Manual** = needs keyboard, screen reader, visual or content review; **Both** = start with a tool, confirm by hand.

## 1. Perceivable

| # | Criterion | Level | Check | Method |
| --- | --- | --- | --- | --- |
| 1.1.1 | Non-text Content | A | Every informative image, icon and control has a text alternative that serves the same purpose; decorative images are hidden (`alt=""`, not focusable); CAPTCHAs offer an alternative | Both |
| 1.2.1 | Audio-only and Video-only (Prerecorded) | A | Transcript for audio-only; transcript or audio track for silent video | Manual |
| 1.2.2 | Captions (Prerecorded) | A | Synchronized, accurate captions on videos with sound | Manual |
| 1.2.3 | Audio Description or Media Alternative (Prerecorded) | A | Important visual information in video is described or a full text alternative exists | Manual |
| 1.2.4 | Captions (Live) | AA | Live streams with speech have captions | Manual |
| 1.2.5 | Audio Description (Prerecorded) | AA | Audio description for visual information not conveyed by the soundtrack | Manual |
| 1.3.1 | Info and Relationships | A | Headings, lists, tables, landmarks, labels and groups are in the markup (not only in styling); data tables have headers; form fields are labelled programmatically | Both |
| 1.3.2 | Meaningful Sequence | A | Reading order in the DOM or accessibility tree matches the visual meaning; CSS reordering doesn't scramble it | Manual |
| 1.3.3 | Sensory Characteristics | A | Instructions don't rely only on shape, size, position or sound ("click the round button on the right") | Manual |
| 1.3.4 | Orientation | AA | Works in portrait and landscape unless one is essential | Manual |
| 1.3.5 | Identify Input Purpose | AA | Personal data fields use the right `autocomplete` tokens (`name`, `email`, `tel`, `street-address`, `one-time-code`...) | Both |
| 1.4.1 | Use of Color | A | Color isn't the only way to show meaning: links in text, errors, required fields, chart series, status | Manual |
| 1.4.2 | Audio Control | A | Audio that plays automatically for more than 3 seconds can be paused or muted | Manual |
| 1.4.3 | Contrast (Minimum) | AA | Text 4.5:1; large text (24px, or 18.66px bold) 3:1; in every theme and state (hover, disabled excepted, placeholder included if it carries information) | Both |
| 1.4.4 | Resize Text | AA | Text zooms to 200% without loss of content or function | Manual |
| 1.4.5 | Images of Text | AA | Real text, not pictures of text, except logos | Manual |
| 1.4.10 | Reflow | AA | At 320 CSS px wide (400% zoom on 1280) content fits one column with no horizontal scrolling, except maps, tables, diagrams | Manual |
| 1.4.11 | Non-text Contrast | AA | 3:1 for control boundaries, focus indicators, icons that convey meaning, chart parts, against adjacent colors | Both |
| 1.4.12 | Text Spacing | AA | No loss when line height 1.5, paragraph spacing 2x, letter spacing 0.12em, word spacing 0.16em are applied | Manual |
| 1.4.13 | Content on Hover or Focus | AA | Tooltips and popovers can be dismissed (Escape) without moving focus, can be hovered, and stay until dismissed | Manual |

## 2. Operable

| # | Criterion | Level | Check | Method |
| --- | --- | --- | --- | --- |
| 2.1.1 | Keyboard | A | Every function works from the keyboard, without timing; custom widgets handle the expected keys | Manual |
| 2.1.2 | No Keyboard Trap | A | Focus can always move away (including from embedded editors, iframes, maps, video players) | Manual |
| 2.1.4 | Character Key Shortcuts | A | Single-key shortcuts can be turned off, remapped, or work only on focus | Manual |
| 2.2.1 | Timing Adjustable | A | Time limits can be turned off, adjusted or extended (warn before session expiry and allow extension) | Manual |
| 2.2.2 | Pause, Stop, Hide | A | Carousels, auto-updating content and animations longer than 5 seconds can be paused | Manual |
| 2.3.1 | Three Flashes or Below Threshold | A | Nothing flashes more than three times a second | Manual |
| 2.4.1 | Bypass Blocks | A | Skip link to main content, or landmarks and headings to jump past repeated blocks | Both |
| 2.4.2 | Page Titled | A | Each page or route has a unique, descriptive title, updated on client-side navigation | Both |
| 2.4.3 | Focus Order | A | Tab order follows meaning; dialogs take and return focus | Manual |
| 2.4.4 | Link Purpose (In Context) | A | Link text with its context says where it goes; no bare "read more" repeated without context | Both |
| 2.4.5 | Multiple Ways | AA | More than one way to find pages: navigation, search, sitemap | Manual |
| 2.4.6 | Headings and Labels | AA | Headings and labels describe their topic or purpose | Manual |
| 2.4.7 | Focus Visible | AA | A visible focus indicator on every focusable element | Manual |
| 2.4.11 | Focus Not Obscured (Minimum) | AA | **New in 2.2.** The focused element is not entirely hidden by sticky headers, footers, cookie banners or chat widgets | Manual |
| 2.5.1 | Pointer Gestures | A | Multi-point or path gestures (pinch, swipe paths) have a single-pointer alternative | Manual |
| 2.5.2 | Pointer Cancellation | A | Actions fire on release (up event), or can be aborted or undone | Manual |
| 2.5.3 | Label in Name | A | The accessible name contains the visible label text, starting with it (so voice control users can say what they see) | Both |
| 2.5.4 | Motion Actuation | A | Shake or tilt actions have a UI alternative and can be turned off | Manual |
| 2.5.7 | Dragging Movements | AA | **New in 2.2.** Anything done by dragging (sliders, reordering, maps) can be done with single clicks or taps | Manual |
| 2.5.8 | Target Size (Minimum) | AA | **New in 2.2.** Targets at least 24 by 24 CSS px, or enough spacing so a 24 px circle around each doesn't overlap another; inline text links excepted | Both |

## 3. Understandable

| # | Criterion | Level | Check | Method |
| --- | --- | --- | --- | --- |
| 3.1.1 | Language of Page | A | `<html lang>` set correctly | Auto |
| 3.1.2 | Language of Parts | AA | Passages in another language have their own `lang` | Manual |
| 3.2.1 | On Focus | A | Focusing something doesn't change context (no navigation or submit on focus) | Manual |
| 3.2.2 | On Input | A | Changing a field doesn't change context unexpectedly (select that navigates on change, auto-submit) unless warned | Manual |
| 3.2.3 | Consistent Navigation | AA | Repeated navigation appears in the same order across pages | Manual |
| 3.2.4 | Consistent Identification | AA | Same function, same name and icon everywhere | Manual |
| 3.2.6 | Consistent Help | A | **New in 2.2.** Help mechanisms (contact, chat, FAQ link) appear in the same relative place across pages | Manual |
| 3.3.1 | Error Identification | A | Errors are described in text and tied to the field | Both |
| 3.3.2 | Labels or Instructions | A | Fields have visible labels and needed format instructions | Both |
| 3.3.3 | Error Suggestion | AA | Error messages say how to fix the problem when known | Manual |
| 3.3.4 | Error Prevention (Legal, Financial, Data) | AA | Submissions with legal or money effects, or that change user data, can be reviewed, corrected, confirmed or reversed | Manual |
| 3.3.7 | Redundant Entry | A | **New in 2.2.** Information already entered in the same process is filled in or selectable, not asked again (unless for security or it's essential) | Manual |
| 3.3.8 | Accessible Authentication (Minimum) | AA | **New in 2.2.** Sign-in doesn't require a cognitive test (remembering, transcribing, puzzles) unless there's an alternative: allow paste and password managers, offer passkeys, email links, or object-recognition CAPTCHAs | Manual |

## 4. Robust

| # | Criterion | Level | Check | Method |
| --- | --- | --- | --- | --- |
| 4.1.2 | Name, Role, Value | A | Every control exposes a correct name, role, state and value to assistive technology; custom widgets update `aria-expanded`, `aria-selected`, `aria-checked`, `aria-pressed` | Both |
| 4.1.3 | Status Messages | AA | Status updates that don't take focus (saved, n results, errors in a toast, cart count) are announced through a live region or `role="status"`/`role="alert"` | Manual |

## Level AAA worth doing anyway

- 2.4.13 Focus Appearance: a thick, high-contrast focus indicator.
- 2.5.5 Target Size (Enhanced): 44 by 44 px, which matches Apple's guidance; Android's guidance is 48 by 48 dp.
- 2.3.3 Animation from Interactions: honour reduced-motion preferences.
- 3.3.9 Accessible Authentication (Enhanced): no object-recognition tests either.
