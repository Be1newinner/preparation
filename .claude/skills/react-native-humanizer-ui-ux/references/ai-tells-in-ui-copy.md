# AI tells in UI copy

Copy written quickly by a language model, or by a tired person imitating marketing, has recognizable habits. Readers may not name them, but they feel them: the app sounds like a template, a brochure or a chatbot. This file adapts the humanizer method (built on Wikipedia's "Signs of AI writing") to the short texts in a mobile app, and to replies from in-app AI features.

The goal is not to fool an AI detector. It is to make the text clear, specific and true to the app's voice.

## Contents

1. The humanizer process for app copy
2. The tells, grouped
3. Words and phrases to question
4. Tells specific to mobile UI
5. In-app AI and chatbot replies
6. Grep checks for a React Native codebase

## 1. The humanizer process for app copy

1. **Mark the tells.** Read every string on the screen or in the flow once, top to bottom, out loud. Note each tell from section 2, strongest first. Look at the shape too: do all empty states follow one template? Does every success end with "!"?
2. **Rewrite.** Keep every true claim and every fact the person needs. Shorten, merge or split freely. Do not add features, numbers, names, dates or promises that are not in the product or the brief.
3. **Check.** Read the new version aloud. Confirm nothing important was lost. Search again for the tells that most often survive: sales words, triads, exclamation marks, "Oops", dashes, and "Let's".
4. **Make it sound like someone.** Removing tells leaves text clean but sometimes flat. Rewrite any line that now reads like a form letter around its main point, in the app's voice. Vary length. Use contractions.

If the app has a voice chart or existing copy the user likes, match it. It overrides the defaults here.

## 2. The tells, grouped

### A. Staging instead of stating

| Tell | Looks like in an app | Instead |
| --- | --- | --- |
| "Not just X, it's Y" | "Not just a to-do list. It's your second brain." | Say what it does: "Capture tasks and find them by date or tag." |
| Run-up before the point | "Here's the thing: your trial ends soon." | "Your trial ends on 20 Dec." |
| Dramatic one-line closer | "Your money. Your rules." under a settings screen | Cut it, or make it a real fact. |
| Deep-sounding saying | "Every journey begins with a single step." on onboarding | "Add your first goal." |
| Arguing with no one | "No complicated setup. No hidden fees. No hassle." | State what is true once: "Free for up to 3 projects." |

### B. Rhythm by rule

| Tell | Looks like | Instead |
| --- | --- | --- |
| Forced triads | "Fast, simple, and secure." on every screen | Keep the one quality that matters here, with evidence. |
| Same opening on every line | "Easily add… Easily share… Easily track…" | Vary or cut the adverb. |
| Dashes everywhere | "Your order — packed with care — arrives soon — track it below" | Periods and commas. Two short sentences. |
| Stacked hedges | "This may possibly take a little while" | "This can take up to a minute." |
| Hidden subject | "Changes have been saved." "Your request is being processed." | "Saved." "Checking with your bank…" |

### C. Inflation and borrowed authority

| Tell | Looks like | Instead |
| --- | --- | --- |
| Sales language | "Unlock a seamless, next-level experience." | Describe the feature. |
| Inflated significance | "Your journey to financial freedom starts now!" after linking a bank | "Your HDFC account is connected." |
| Overused words | "Elevate", "empower", "effortless", "curated", "delve" | Plain verbs: "see", "add", "find", "pick". |
| Borrowed authority | "Experts agree…", "Loved by millions" (without data) | Real, sourced numbers, or nothing. |
| Fancy verbs for simple ones | "serves as", "boasts", "features", "leverage", "utilize" | "is", "has", "use". |
| Vague connection | "Linked to better sleep" | Say the real relationship, or drop it. |

### D. Formatting by rule

| Tell | Looks like | Instead |
| --- | --- | --- |
| Emoji as decoration | "🚀 Get started", "✨ New", "🎉 Saved!" | Plain text; a proper icon from the icon set if an icon helps. |
| Exclamation marks on routine text | "Saved!", "Welcome back!", "Done!" | Periods or none. Keep "!" for rare celebrations, one at most. |
| Title Case Everywhere | "Manage Your Payment Methods" | Sentence case: "Manage payment methods". |
| Bold labels on every line | "**Fast:** … **Secure:** …" in an onboarding card | Plain sentences, or a real list with icons. |

### E. Leftovers from the chat or the draft

| Tell | Looks like | Instead |
| --- | --- | --- |
| Chatbot residue | "Certainly! Here's your summary.", "Great question!", "I hope this helps!" | The answer itself. |
| Knowledge-limit disclaimers | "As of my last update…" in a shipped string | Remove it, or show a real "Updated 2 h ago". |
| Placeholder guesses | "Join 10,000+ happy users", "John Doe", "Lorem ipsum" | Real data from the brief, or `[count]`, `[name]` placeholders flagged for the team. |
| Describing the UI | "Below you'll find a list of your orders." | Show the list. The heading does the work. |
| Title repeated in body | Title "Notifications", body "Manage your notifications here." | A body that adds something, or no body. |

### F. Writing for the wrong reader

| Tell | Looks like | Instead |
| --- | --- | --- |
| Over-explaining | Three sentences on what a password is | One helper line with the rule. |
| Talking about the system | "The server returned an unexpected response." | What it means for the person and what to do. |
| Talking down | "Simply tap the button" | "Tap Save". "Simply", "just" and "easy" make people who struggle feel worse. |

## 3. Words and phrases to question

These are not banned. Each one should survive a "what does this actually mean here?" test.

- **Hype:** seamless, effortless, elevate, empower, unleash, unlock, supercharge, next-level, game-changing, revolutionary, cutting-edge, world-class, best-in-class, magic, powerful, robust.
- **Filler:** simply, just, easily, quickly, actually, basically, in order to, please note, at this time, kindly.
- **Fake warmth:** Oops, Uh-oh, Whoops, Yay, Awesome!, Woohoo, Hooray, Hey there, Don't worry, Sit tight, Hang tight, Bear with us.
- **Chatbot:** Certainly, Absolutely, Great question, I hope this helps, Feel free to, Happy to help, Let me know if, As an AI.
- **Corporate:** utilize, leverage, facilitate, functionality, solution, ecosystem, journey (for a sign-up flow), experience (as a noun for the app).
- **Vague action labels:** Submit, OK, Proceed, Click here, Learn more (when repeated), Continue (when the next step has a name).

## 4. Tells specific to mobile UI

- **Every empty state uses the same sentence shape** ("No X yet. Start by adding your first X!"). Write each one for its situation (see `microcopy-patterns.md`, section 4).
- **"Let's" everywhere.** "Let's get started", "Let's set up your profile", "Let's go". Once, maybe. On every screen, it sounds scripted.
- **Greeting by time of day on every launch.** "Good morning, Rahul! ☀️" on a banking home screen grows stale by day three. Use it, if at all, where the greeting carries information (a daily summary) and get the name and time zone right.
- **Fake personalization.** Inserting the first name into every sentence ("Rahul, your settings are saved, Rahul"). Use the name rarely, where a person would.
- **One-size tone.** The same perky voice on the payment failure as on the streak badge.
- **Over-thanking.** "Thanks for tapping Save!" Thank people for real contributions only.
- **Invented social proof.** "4.9★ from 50,000 reviews" in a prototype that has no reviews.
- **Celebration inflation.** Confetti and "Amazing!" for routine actions (the companion skill flags the visual side; this is the verbal side).

## 5. In-app AI and chatbot replies

When the app has an AI feature (assistant, summaries, smart replies), its output is copy too.

- **Be honest that it is AI.** Label AI-generated content ("Summary by AI") and never let a bot claim to be human or have feelings it does not have. If a person can take over, say when that happens.
- **Give the model the app's voice.** Put the voice chart and the words-to-avoid list from section 3 into its system prompt, plus the instruction to answer first and skip greetings, praise and sign-offs.
- **Strip residue in the UI layer too.** Even with a good prompt, models drift. A light post-processing step can drop leading "Certainly!"-style openers and trailing "Let me know if…" lines before display. Do not rewrite meaning; only trim known filler.
- **Keep replies short on mobile.** Lead with the answer, then detail on demand ("Show more"). Use the platform text styles, not markdown dumps with headings and bold.
- **Make uncertainty visible, not hedged.** Instead of "It may possibly be…", say what is known and what is not, and offer a way to check.
- **Errors from the AI feature follow the error pattern.** "Couldn't create a summary right now. Try again, or read the full note." Not "As an AI language model, I am unable to…".
- **Feedback controls in plain words.** "Helpful" / "Not helpful", with an optional reason. Thank people once for the feedback.

## 6. Grep checks for a React Native codebase

Run these over string files and screens to find candidates. Each hit is a prompt to look, not an automatic fix.

```bash
# Hype and filler words in user-facing strings
rg -n -i "seamless|effortless|elevate|empower|unleash|unlock|supercharge|next-level|cutting-edge|world-class|leverage|utilize" src/ locales/ --glob '!**/*.test.*'

# Fake warmth and chatbot residue
rg -n -i "oops|uh-oh|whoops|woohoo|hang tight|sit tight|don't worry|certainly|great question|hope this helps|feel free to|as an ai" src/ locales/

# Vague action labels
rg -n "['\"](Submit|OK|Ok|Proceed|Click here)['\"]" src/ locales/

# Exclamation marks in strings (review each)
rg -n "['\"][^'\"]*![\"']" locales/ src/ --glob '*.{json,ts,tsx}'

# Emoji inside strings
rg -n "[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]" locales/ src/

# Blame and system-speak in errors
rg -n -i "you (entered|typed|provided|failed)|invalid |is required|unexpected error|something went wrong|error occurred" src/ locales/

# String concatenation for plurals or counts
rg -n "\+ ?['\"] ?(item|items|message|messages|day|days|photo|photos)" src/

# Placeholder names and fake data
rg -n -i "john doe|jane doe|lorem ipsum|acme|10,000\+|happy users" src/ locales/

# Generic permission purpose strings
rg -n -i "needs access to|requires access|for the best experience" app.json app.config.* ios/*/Info.plist
```

Adjust the folders to where the app keeps its strings.
