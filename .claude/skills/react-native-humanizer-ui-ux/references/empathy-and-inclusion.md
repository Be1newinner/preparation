# Empathy and inclusion

A humane app works for the person in front of it, not an imagined average user. That person may be older or younger than you expect, reading in a second language, using a screen reader, holding a baby in one arm, or having the worst day of their year. Inclusion is not only avoiding offense; an inoffensive app can still leave people out. It is designing so that more people feel the app was made with them in mind.

## Contents

1. Design for stress, not only for the happy path
2. Sensitive moments
3. Plain language
4. Inclusive language
5. People, names, gender and identity
6. Representing people in images and examples
7. Culture, humor and localization
8. Disability and accessible copy
9. Quick checklist

## 1. Design for stress, not only for the happy path

Assume some people meet each screen at a bad moment: a card declined at a checkout queue, a medical result, a missed flight, a locked account, a reminder about someone who died.

- Walk every flow once as someone who is rushed, upset or anxious. Remove anything that would feel flippant, demanding or cheerful at that moment.
- Ask "what is the worst situation in which someone sees this message?" and write for that, especially for automated content: memories, anniversaries, "on this day", year-in-review, birthday prompts, re-engagement notifications.
- Give control over automated emotional content: let people hide a memory, mute a person, or turn off "on this day" style features.
- Never use guilt or fear to drive engagement ("You're falling behind", "Don't lose everything").

## 2. Sensitive moments

Health, money, safety, legal status, relationships, grief, and account security need extra care.

- Use the plainest, calmest tone in the app. No humor, no exclamation marks, no emoji.
- Say what happened, what it means, and what they can do, in that order. Don't hide bad news in vague language, and don't dramatize it either.
- Don't guess or label feelings ("We know this is hard"). Show care through clarity, privacy and practical next steps (a phone number, a person, a deadline).
- Explain privacy in context: who can see this, whether it is shared, how to delete it.
- Protect people around the user too: preview text on lock screens should not reveal sensitive details by default ("New message from your clinic", not the result).
- Make help findable: a support link that reaches a person, and where relevant, the right local emergency or helpline information.

## 3. Plain language

Plain language helps everyone, and helps most the people who are tired, distracted, reading in a second language, or living with cognitive disabilities.

- Common words over rare ones: "use" not "utilize", "start" not "initiate", "about" not "approximately", "help" not "facilitate".
- One idea per sentence. Short sentences. Active voice with a clear subject.
- Most important point first; details after.
- Define a needed technical term once, or replace it: "two-factor authentication" → "a code from your phone each time you sign in".
- Avoid idioms and slang ("hit the ground running", "piece of cake", "no-brainer"). They confuse, mistranslate, and some carry exclusionary history.
- An academic or legalistic tone signals "this app is for experts". Unless the audience really is expert, write for a broad reading level.
- Read it aloud. Ask someone outside the team to explain it back.

## 4. Inclusive language

- Address people directly as "you". Don't call them "the user" in anything they read.
- Avoid unnecessary gender: "Subscribers can post recipes" instead of "a subscriber can post his or her recipes". This also localizes better into gendered languages.
- Use neutral terms: "everyone" not "guys", "staff hours" not "man-hours", "allowlist / blocklist" not "whitelist / blacklist", "primary / replica" not "master / slave".
- Don't use disability or illness as a metaphor for something bad ("crippled", "lame", "blind to", "crazy", "OCD about").
- Don't assume family, relationship, home, income, education or body. Security questions like "What was your first car?" or prompts like "Invite your husband" exclude many people.
- Avoid assuming wealth or a specific lifestyle in examples and imagery.

## 5. People, names, gender and identity

- Ask for gender only if the app truly needs it (health, legal). When you do, offer inclusive options (for example: woman, man, non-binary, self-describe, prefer not to say), and let people set the pronouns the app uses for them.
- Prefer non-gendered avatars and generic person icons when depicting "a person". Let people customize their own avatar.
- Names:
  - One "Full name" field fits more people than "First name" + "Last name". Add an optional "What should we call you?" for greetings.
  - Allow any characters, spaces, apostrophes, hyphens and long names. Never "correct" a name's capitalization.
  - Don't require a surname. Many people have one name.
- Dates and places: don't assume a country, calendar, or address format. Use the device locale (`expo-localization`, `Intl`) for formatting and let people change it.
- Titles and honorifics ("Mr/Ms") are rarely needed. Leave them out unless the context requires them.

## 6. Representing people in images and examples

- When you show people (illustrations, onboarding art, example profiles, stock photos), show a range of ages, skin tones, body types, abilities and family types, doing everyday things.
- Avoid stereotypes in roles (only male doctors, only female nurses) and in settings (luxury homes as the default).
- Example and placeholder data should be realistic and varied, and clearly fake: `[name]` in specs, a diverse set of plausible names in demos. Never invent "real-looking" testimonials.
- Mascots and characters: friendly, simple, culturally neutral, and they don't need a gender.

## 7. Culture, humor and localization

- Humor is subjective and rarely survives translation. A joke that delights one market can confuse or insult another. If you use it, keep it in low-stakes places, make sure the line still works when translated literally, and give translators freedom to replace it.
- Colors, gestures and symbols carry different meanings across cultures (white, red, a thumbs-up, an owl). Check them for each launch market.
- Leave room for text to grow 30 to 40% (and more for some languages); never design copy to fit a fixed width.
- Support right-to-left languages where the app does: mirror layouts and directional icons.
- Tone itself differs by culture: the right level of formality in Japanese or German differs from casual US English. Let localization teams adapt tone, not just translate words. Keep a tone note per key.
- Mixed-language users exist (for example, Hinglish speakers in India). If your audience writes that way, research it with real users before imitating it; done badly, it reads as a costume.

## 8. Disability and accessible copy

- Disability is a spectrum, and everyone experiences temporary or situational limits (a broken arm, bright sun, a noisy train). Words and design should work with sight, hearing or touch alone.
- Never rely on color, position or shape alone in copy: "Tap the green button" or "the button on the right" fails many people. Name the control by its label: "Tap Save".
- Don't make people read or hear the same thing twice: accessibility labels should add meaning, not repeat the visible text plus "button".
- Captions or transcripts for audio and video; descriptions for meaningful images (`accessibilityLabel` on the image), none for decorative ones.
- People-first language by default ("people with low vision"), but follow how a person or community describes itself when you know it (many Deaf and autistic people prefer identity-first language).
- Time limits (OTP timers, sessions, quizzes): say how long people have, warn before time runs out, and let them extend where possible.

## 9. Quick checklist

- [ ] Every flow walked once as a stressed or upset person; nothing flippant left in it.
- [ ] Sensitive screens have no humor, emoji or exclamation marks, and lock-screen previews hide sensitive details.
- [ ] Plain words, short sentences, no idioms; technical terms defined or replaced.
- [ ] No unnecessary gender, no assumptions about family, money, body or education.
- [ ] Name fields accept real names from any culture; gender asked only if needed, with inclusive options.
- [ ] Images and example data show varied people without stereotypes.
- [ ] Copy never relies on color or position to identify a control.
- [ ] Strings have translator notes; layouts survive long translations and RTL.
