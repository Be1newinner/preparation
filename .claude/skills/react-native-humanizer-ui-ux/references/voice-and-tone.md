# Voice and tone

Voice is who the app is. It stays the same on every screen. Tone is how that person speaks in a given moment. It changes with the situation, the way a good friend sounds different at a party and at a hospital.

## Contents

1. Write a voice chart
2. The four tone dials
3. The tone map: moments in a mobile app
4. Pronouns: you, we, I and my
5. Word list and consistency
6. Keeping voice in code
7. Common voice mistakes

## 1. Write a voice chart

If the app has no written voice, write one before changing copy. Keep it to one screen.

```md
# Voice: <app>

We sound like: <one sentence, a specific person, e.g. "a calm pharmacist who explains things once, clearly">

| Trait | This | But not |
| --- | --- | --- |
| Plainspoken | everyday words, short sentences | blunt or cold |
| Encouraging | notices progress, suggests next steps | gushing, pushy or needy |
| Steady | calm in problems, honest about causes | robotic or evasive |

Words we use: <the app's own nouns: "trip", "booking", "pass">
Words we avoid: <"utilize", "seamless", "journey", internal names>
Casing: sentence case. Contractions: yes. Exclamation marks: celebrations only, one at most.
```

Guidance for choosing traits:

- Pick traits from the subject and audience, not from a list of nice adjectives. A banking app might be trustworthy and precise; a running app might be energetic and direct; a kids' reading app might be gentle and playful.
- Every trait needs its "but not". The failure mode of "friendly" is "overfamiliar"; of "confident" is "arrogant"; of "fun" is "exhausting".
- Write like a person talks: contractions ("you're", "can't"), short sentences, sentence fragments where they read naturally. Read it out loud. If no person would say it, rewrite it.
- Default for most apps: warm but plain, helpful but brief. Personality is a seasoning, not the meal.

## 2. The four tone dials

Tone can be described on four independent dials. Set them per moment, not once for the app.

| Dial | One end | Other end |
| --- | --- | --- |
| Formality | formal | casual |
| Humor | serious | funny |
| Respect | respectful | irreverent |
| Energy | matter-of-fact | enthusiastic |

Research on these dials shows tone changes how friendly and trustworthy people find a product, and that the effect depends on context. A funny, casual tone can feel friendly on a music app and careless on an insurance claim. When unsure, move toward serious, respectful and matter-of-fact: it is rarely wrong, while misplaced jokes often are.

## 3. The tone map: moments in a mobile app

Place each message type on this map before writing it. The voice stays the same; the dials move.

| Moment | Goal | Tone | Example |
| --- | --- | --- | --- |
| Everyday task (lists, settings, routine saves) | get out of the way | plain, brief, almost invisible | "Saved" |
| Learning (onboarding, first use, new feature) | build confidence | clear, explains why, never assumes prior knowledge | "Add a backup email so you can sign in if you lose your phone." |
| Small error (form field, offline retry) | fix it fast | calm, specific, the fix first | "Enter a date after today." |
| Serious problem (payment failed, data loss risk, outage) | protect trust | direct, honest about impact, no jokes, apologize if at fault | "Your payment didn't go through, so the order isn't placed yet. Try another card or check with your bank." |
| Waiting (loading, uploading, processing) | reassure and inform | factual, shows progress or what is happening | "Uploading 3 of 12 photos…" |
| Success, routine | confirm and move on | simple, past tense of the same verb | "Message sent" |
| Success, meaningful (first booking, goal reached) | acknowledge effort | warm, specific to what they did | "Your first trip is booked. Your tickets are in Trips." |
| Rare celebration (anniversary, big milestone) | share the moment | genuine, a little more personality | "One year of runs. 412 km, all yours." |
| Sensitive (health, money trouble, grief, safety, account security) | respect and support | gentle, plain, no humor, no assumptions about feelings | "Your account is locked for your safety. Reset your password to get back in." |
| Asking for something (permission, review, upgrade, notifications) | earn a yes honestly | explain the benefit, make "no" easy | "Turn on reminders to get a nudge before each class. You can change this anytime." |

Rules that come out of the map:

- The more stressed or blocked the person is, the plainer and more direct the copy. Save the wink for calm moments.
- Do not assume or name the person's emotion. Describe the situation and the next step; let them feel what they feel. "Don't worry" often makes people worry.
- Do not celebrate what people do not see as an achievement. Saving a setting is not a win. Paying a bill is not "Awesome!".
- Do not take credit for the person's success. "You hit your goal", not "We did it!".
- Do not promise outcomes you cannot guarantee ("You're 2 steps from your first sale").

## 4. Pronouns: you, we, I and my

Published guidance disagrees here, so this skill sets one rule:

- **You** for the person, in almost all UI text. Avoid "the user", "the customer", "the player" in anything they read.
- **Make the thing the subject** in errors and status: "Couldn't load messages", "This card was declined", "That code has expired". This avoids both blaming ("You entered…") and a vague narrator ("We're having trouble…").
- **We** only when the company or team really did or will do something and that is clear: "We've sent a code to your email", "We're fixing an outage that affects payments". Never "we" for the device or the app doing routine work.
- **I / my** only where the person speaks to the app, mostly in choice labels and toggles ("I agree to the terms" is legal copy; prefer "Remember me" over "Remember my login"). Do not mix "your" and "my" for the same thing on one screen ("Your profile" in the header, "My profile" in the tab bar).
- **Skip possessives when context is clear.** "Favorites" works as well as "Your favorites".

## 5. Word list and consistency

People trust apps that use the same word for the same thing.

- Keep a word list next to the voice chart: the app's nouns, the verbs for its main actions, and words to avoid.
- One verb per action across the app and its states: "Delete" (not "Remove" on one screen and "Trash" on another) → "Deleting…" → "Deleted".
- Use the person's word, not the database's. People have "messages", not "threads"; "payments", not "transactions"; "photos", not "assets".
- Pick a word for the app's buttons in multi-step flows ("Continue" or "Next") and use it everywhere; end flows with "Done".
- Use the platform's words for platform things: "tap" on touch screens, "Settings" on iOS, "Settings" or the system name on Android, "Face ID" not "biometric authentication".

## 6. Keeping voice in code

Voice survives only if it is easy to follow. In a React Native app:

- Keep strings out of JSX in one place: i18n JSON files with `i18next` / `react-i18next`, `react-intl`, or a typed `copy.ts` for single-language apps. Group by screen, with the shared word list at the top.
- Put a short `VOICE.md` (the chart above) next to the string files, so the next person or agent reads it before writing.
- Use interpolation and real plural rules, never string concatenation:

```ts
// en.json
{
  "inbox": {
    "unread_one": "{{count}} unread message",
    "unread_other": "{{count}} unread messages",
    "empty_title": "You're all caught up",
    "empty_body": "New messages will show up here."
  }
}

// Inbox.tsx
const { t } = useTranslation();
<Text>{t('inbox.unread', { count })}</Text>
```

- Give translators context: a comment or description per key ("Button. Sends the message. Max 12 characters"). Tone does not survive translation without it.
- Keep accessibility labels in the same files and voice as the visible text.

## 7. Common voice mistakes

| Mistake | Looks like | Instead |
| --- | --- | --- |
| Robot voice | "Operation completed successfully." "Invalid input." | "Saved." "Enter a phone number with 10 digits." |
| Brochure voice | "Unlock a seamless, next-level experience." | Say what it does: "Sync your notes across devices." |
| Overfamiliar voice | "Hey bestie! Ready to crush it?" | Friendly without pretending to be close: "Ready when you are." |
| Mood swings | Playful onboarding, legalistic settings, shouty errors | One voice chart, tone map per moment |
| Forced quirk | Jokes on every loading screen and error | Quiet by default, personality in one or two earned places |
| Mascot overload | A character narrating every screen | Let the mascot appear, not talk, unless the brand is built on it |
