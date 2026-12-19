---
name: react-native-humanizer-ui-ux
description: Make a React Native or Expo app feel like people made it for people. Covers finding the app's voice, matching tone to the moment, human microcopy for buttons, errors, empty states, permissions, notifications and paywalls, removing AI-writing tells from UI text and in-app AI replies, empathy and inclusive language, and personality and delight that respect the task. Use when writing or rewriting app copy, when a screen reads cold, robotic, salesy or "AI-generated", when designing error, empty, success or onboarding moments, or when asked to humanize, warm up or review the feel of mobile UI.
metadata:
  version: "1.0.0"
  sources: "Merged from the Humanizer agent skill and published guidance by Apple, Google, Atlassian, Shopify, Mailchimp, Microsoft and Nielsen Norman Group. See SOURCES.md."
  companion: "react-native-ui-ux (layout, tokens, platform idioms, motion, accessibility, performance)"
---

# Humanizer UI/UX for React Native

A human interface is not one with jokes in it. It is one where every word and every reaction sounds like it came from a thoughtful person who knows what you are trying to do, how it is going for you right now, and when to get out of the way.

People notice this quickly, and they notice its absence even faster. Copy that sounds like a template, a sales page or a chatbot makes an app feel careless, even when the layout is good.

A humanized screen is one where:

1. the words are plain, specific and sound like one consistent person (the **voice**),
2. that person reads the room: calm in errors, brief in routine tasks, warm in rare wins (the **tone**),
3. nothing blames, scolds, oversells, or pretends,
4. empty, error, waiting and permission moments are designed as carefully as the happy path,
5. personality shows up in a few chosen places, never at the cost of the task,
6. it welcomes everyone: any culture, ability, gender, reading level or bad day.

## How this skill fits with `react-native-ui-ux`

This skill is about **words, tone, empathy and personality**. Its companion skill, [`react-native-ui-ux`](../react-native-ui-ux/SKILL.md), covers layout, tokens, platform idioms, motion mechanics, accessibility APIs and performance. Use both on most screens.

- Visual tells of generated UI (gradient heroes, card soup, emoji icons) live in the companion's `references/review-checklist.md`. This skill covers the **verbal** tells.
- How to animate (springs, reduced motion, UI thread) lives in the companion's `references/motion-and-gestures.md`. This skill decides **when a moment deserves personality** at all.
- Accessibility props live in the companion's `references/accessibility-and-content.md`. This skill covers what the labels and announcements should **say**.

## How to use this skill

Load the reference that matches the job. Do not load all of them.

| Job | Read |
| --- | --- |
| New app, rebrand, or "our copy feels inconsistent" | `references/voice-and-tone.md` |
| Writing or fixing buttons, errors, empty states, toasts, alerts, permissions, notifications, onboarding, paywalls | `references/microcopy-patterns.md` |
| Copy reads robotic, salesy or AI-written; in-app AI or chatbot replies | `references/ai-tells-in-ui-copy.md` |
| Sensitive topics, inclusive language, names, gender, culture, localization | `references/empathy-and-inclusion.md` |
| Celebrations, mascots, illustrations, playful moments, haptics with feeling | `references/personality-and-delight.md` |
| Reviewing or auditing an app's copy and feel | `references/humanizer-review.md` |

## The workflow

### 1. Find the voice before writing a word

In an existing app, look first.

- Find where strings live: an i18n setup (`i18next`, `react-intl`, `expo-localization` + JSON), a `copy.ts`/`strings.ts`, or inline JSX text. Extend what exists. If copy is scattered inline, propose moving it to one place, but do not do it unasked in a large app.
- Read 20 to 30 existing strings (titles, buttons, errors, empty states). Note the person they sound like, the casing, the pronouns, and the terms used for the app's main objects.
- Look for a brand or content guide in the repo (`VOICE.md`, `CONTENT.md`, `DESIGN.md`, a docs folder). If the user or brief names a voice, it beats every default here.

If no voice exists, write a short voice chart (see `references/voice-and-tone.md`): three traits, each with "this, but not that", plus a small word list.

### 2. Map tone to the moment

Before writing copy for a flow, place each message on the tone map: routine, learning, small error, serious problem, waiting, success, rare celebration, sensitive. The same voice speaks differently in each. A payment failure and a 30-day streak should not sound alike.

### 3. Write the words

Use the patterns in `references/microcopy-patterns.md`. The core rules:

- Lead with what the person wants, then what to do. Put the important word first.
- Verbs on buttons, and the same verb through the flow: "Send" → "Sending…" → "Sent".
- Errors: what happened, why if known, and the fix, next to where it happened.
- Empty states: what goes here, and one action that fills it.
- Cut every word that does not change what the person understands or does.

### 4. Run the humanizer pass

Read every new or changed string out loud, then check it against `references/ai-tells-in-ui-copy.md`. Remove sales language, inflated significance, forced triads, filler interjections, chatbot residue and decorative punctuation. Then read it again: removing tells is half the job, the result must still sound like a person.

### 5. Add personality only where it is earned

Spend personality in one or two places that matter to people (first success, a real milestone, an empty state they will see once). Keep routine screens quiet. Check `references/personality-and-delight.md` before adding a celebration, a mascot line, a playful loading message or a custom haptic.

### 6. Check it like a person would

Walk the main flow as three people: a first-time user, a power user in a hurry, and someone having a bad day (offline, payment declined, wrong password twice). Try the largest text size, VoiceOver or TalkBack, and at least one other language length. Report what you checked.

## Non-negotiables

These hold on every screen unless the user explicitly asks otherwise.

**Clarity before charm**
- If a line is clever but unclear, cut the cleverness. "Send" beats "Let's do this!".
- One idea per message. Most important information first.
- Use the person's words for things, not internal or technical names. Same thing, same word, everywhere.

**Respect**
- Never blame the person ("You entered an invalid code"). Make the problem the subject ("That code has expired. Get a new one.").
- No humor, "Oops!", "Uh-oh" or "Whoops" in errors, warnings, money, health, security or loss.
- No "sorry" for routine problems. One plain apology when the app is at fault and it cost the person something.
- No guilt, shame or manipulation: no confirmshaming ("No thanks, I hate saving money"), fake urgency, fake scarcity or hidden cancel paths.
- Do not tell people how they feel ("Don't worry!", "You'll love this!").

**Honesty**
- Never invent numbers, testimonials, reviews, names or social proof. Use clear placeholders (`[price]`, `[name]`) when real content is missing.
- Never claim success before it happens. Say "Sending…" until the server confirms, then "Sent".
- An AI feature says it is AI. A bot never claims to be a person.

**Plain and inclusive**
- Address the person as "you". Avoid "the user" in UI text. Use "we" only when the company really acted ("We've fixed the sync issue"), never as a vague narrator.
- Plain words, short sentences, no idioms that break in translation, no unneeded gender.
- Sentence case for UI text unless the brand says otherwise. Numerals for counts. Real ellipsis "…" for progress.

**Mechanics (React Native)**
- All user-facing strings go through the app's string system, with plurals handled by `Intl.PluralRules` or the i18n library, never `count + " item(s)"`.
- Dates and times read the way people say them, with `Intl.RelativeTimeFormat` ("2 min ago", "yesterday") or `Intl.DateTimeFormat` from the device locale.
- Async results that appear silently get announced with `AccessibilityInfo.announceForAccessibility` in the same words shown on screen.
- Permission purpose strings (`NSCameraUsageDescription` and friends in `app.json` / `app.config.ts`) explain the benefit in human words, never "This app needs camera access."

## Output

When writing or rewriting copy: change the strings in place (in the app's string files when they exist), then list a short before → after table for the lines that matter most, and one line on the voice and tone you applied. The strings are the deliverable; do not pad them into an essay.

When reviewing: use the format in `references/humanizer-review.md`: `file:line - "current" → "suggested" (reason)`, grouped by file, most harmful first.

## Where this came from

This skill merges the most widely used open humanizer agent skill (which turns Wikipedia's "Signs of AI writing" into an editing process) with published voice, tone, writing and inclusion guidance from Apple, Google Material, Atlassian, Shopify Polaris, Mailchimp and Microsoft, and research from Google Design and Nielsen Norman Group. Where they disagreed (for example, whether errors should say "we"), the rule that is kindest and clearest for a mobile user won. All text is written fresh. See `SOURCES.md` for the ranked list, links, licenses and what came from each.
