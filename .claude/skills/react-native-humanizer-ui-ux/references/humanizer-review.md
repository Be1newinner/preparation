# Humanizer review

Use this to review a screen's copy and feel, or to audit a whole app. It complements the companion skill's `references/review-checklist.md`, which covers layout, platform, motion mechanics, accessibility APIs and performance. Run both for a full UI/UX review.

## Contents

1. How to run the review
2. Fast pass (every screen)
3. Moment checks
4. The 15 verbal tells
5. Output format

## 1. How to run the review

1. Collect the strings for the screen or flow: string files, inline JSX text, `Alert.alert` calls, toasts, notification payloads, permission purpose strings in `app.json` / `Info.plist` / `AndroidManifest.xml`, accessibility labels, and AI-feature prompts.
2. Read the app's voice chart if one exists (`VOICE.md`, a brand guide). If not, infer the voice from the best existing copy and say so.
3. Read the flow out loud as three people: first-time user, hurried regular, someone having a bad day.
4. Run the grep checks in `ai-tells-in-ui-copy.md`, then read each hit in context.
5. Rank findings by harm: blame, manipulation and dishonesty first; then confusion; then tone drift; then polish.

## 2. Fast pass (every screen)

**Clear**
- [ ] The title names the place or task in the person's words.
- [ ] Every button starts with a verb that says what happens; no "OK", "Submit", "Click here".
- [ ] The same thing has the same name everywhere; the same action uses the same verb through its states.
- [ ] Most important information first; one idea per message.

**Kind**
- [ ] No message blames the person; errors make the problem the subject and give the fix.
- [ ] No "Oops", jokes, "sorry" or "please" in routine errors.
- [ ] Tone matches the moment: plain in routine and serious moments, warm only where earned.
- [ ] No guilt, fake urgency, confirmshaming or hidden "No" options.

**Honest**
- [ ] No invented numbers, reviews, testimonials, names or social proof.
- [ ] Success is claimed only after it happened.
- [ ] Prices, renewals and trial ends are stated plainly before the person commits.
- [ ] AI features say they are AI; no bot claims to be human.

**Human**
- [ ] No sales words, inflated significance, forced triads, chatbot residue or decorative emoji.
- [ ] Exclamation marks only in rare celebrations, one at most.
- [ ] Contractions and everyday words; reads naturally aloud.
- [ ] Personality appears in at most one or two earned places on this screen.

**Inclusive**
- [ ] Plain language, no idioms, no unnecessary gender, no assumptions about family, money or body.
- [ ] Copy never relies on color or position alone ("the green button").
- [ ] Accessibility labels say what controls do, in the same voice; silent results are announced.
- [ ] Plurals, dates and numbers use real locale rules; translators have context.

## 3. Moment checks

| Moment | Check |
| --- | --- |
| Error | Next to the cause? Says what happened and the fix? Keeps input? Weight matches severity? |
| Empty | Says what goes here? One action to fill it? Different words for first use, cleared, no results, filtered? Not shown during loading? |
| Loading | Silent if fast? Says what is happening if slow? Progress for long waits? No optimistic "Done"? |
| Success | Past tense of the same verb? Celebration only if the person would call it an achievement? Shown once? |
| Destructive | Native alert only for rare, irreversible actions? Title names the object? Destructive button styled and labeled with the verb? Undo for routine deletes? |
| Permission | Asked in context, after a primer? Purpose string states the benefit specifically? Useful path if declined? |
| Notification | News first, specific, useful now? No clickbait or guilt? Opens the right place? Sensitive previews hidden? |
| Paywall / cancel | Price, period and trial end clear? Real "Not now"? Cancel as easy to find as subscribe? |
| Sensitive | Calm and plain? No humor or emoji? Privacy explained in context? Help reachable? |

## 4. The 15 verbal tells

Review prompts, not blanket bans. Flag a tell when it confuses, misleads, or makes the app sound like a template.

| # | Tell | Example | Instead |
| --- | --- | --- | --- |
| 1 | The robot | "Operation completed successfully." | "Saved." |
| 2 | The blamer | "You entered an invalid code." | "That code has expired. Get a new one." |
| 3 | The brochure | "Unlock a seamless experience." | What the feature does, plainly. |
| 4 | The fake friend | "Oops! Our bad 😅" on a payment failure | Calm facts and the fix. |
| 5 | The cheerleader | "Awesome!" for saving a setting | "Saved", or nothing. |
| 6 | The vague button | "OK", "Submit", "Continue" before a consequence | The verb and the object. |
| 7 | The template empty state | "No X yet. Start by adding your first X!" on every screen | Words written for each situation. |
| 8 | The fake number | "Join 10,000+ happy users" with no data | Real data or nothing. |
| 9 | The guilt trip | "No thanks, I don't like saving money" | "Not now". |
| 10 | The chatbot | "Certainly! Here's your summary. I hope this helps!" | The summary. |
| 11 | The triad | "Fast. Simple. Secure." | The one claim that matters, with evidence. |
| 12 | The decorator | "🚀 Get Started", Title Case, stacked dashes | Plain sentence case. |
| 13 | The over-explainer | Three sentences of help for an obvious field | One helper line. |
| 14 | The system speaker | "Request failed with status 503." | What it means and what to do. |
| 15 | The demand | "This app needs access to your location." | The benefit, and a way to say no. |

## 5. Output format

Group findings by file, most harmful first. One line each:

```
src/screens/Checkout.tsx
- 88: "Oops! Payment failed 😅" → "Your payment didn't go through, so you weren't charged. Try another card." (fake friend, joke in a money error)
- 142: "Submit" → "Pay ₹1,240" (vague button)

locales/en.json
- inbox.empty: "No messages yet. Start by sending your first message!" → "No messages yet. When someone writes to you, it'll show up here." (template empty state; the person can't start a conversation from this screen)

app.json
- expo-camera cameraPermission: "This app needs camera access." → "Allow camera access to scan receipts and add them to your expenses." (the demand)
```

End with three lines at most: the voice you applied, any voice question for the team (for example, "Should errors ever say 'we'?"), and what you could not check (live notifications, translations, the AI feature's real output).

When asked to fix rather than review, apply the changes in the string files and give a short before → after table for the most important lines.
