# Sources and credits

`react-native-humanizer-ui-ux` merges ideas from one open agent skill and published guidance by well-known companies and researchers, ranked below by how much they shaped this skill for React Native work. All text in this skill is written fresh in our own words; no source text was copied. Examples are our own.

Sources were read on 14 December 2026.

| # | Source | Publisher | Link | License |
| --- | --- | --- | --- | --- |
| 1 | Humanizer (agent skill) | blader (GitHub), built on Wikipedia's "Signs of AI writing" by WikiProject AI Cleanup | [github.com/blader/humanizer](https://github.com/blader/humanizer) | MIT |
| 2 | Human Interface Guidelines: Writing, and Inclusion | Apple | [Writing](https://developer.apple.com/design/human-interface-guidelines/writing), [Inclusion](https://developer.apple.com/design/human-interface-guidelines/inclusion) | © Apple, all rights reserved; ideas only |
| 3 | Atlassian Design System: Voice and tone, Error messages, Empty state | Atlassian | [Voice and tone](https://atlassian.design/foundations/content/voice-tone), [Error messages](https://atlassian.design/foundations/content/designing-messages/error-messages), [Empty state](https://atlassian.design/foundations/content/designing-messages/empty-state) | © Atlassian, see [atlassian.design/license](https://atlassian.design/license); ideas only |
| 4 | Polaris / Shopify app design: Voice and tone | Shopify | [shopify.dev voice and tone](https://shopify.dev/docs/apps/design/content/voice-and-tone) | No content license stated; ideas only |
| 5 | Material's communication principles: Intro to UX writing | Google | [codelabs.developers.google.com](https://codelabs.developers.google.com/codelabs/material-communication-guidance) | CC BY 4.0 (code samples Apache-2.0) |
| 6 | Better, easier, emotional UX: the research behind Material 3 Expressive | Google Design | [design.google](https://design.google/library/expressive-material-design-google-research) | © Google; findings summarized |
| 7 | Mailchimp Content Style Guide: Voice and tone | Mailchimp (Intuit) | [styleguide.mailchimp.com](https://styleguide.mailchimp.com/voice-and-tone/) | CC BY-NC 4.0; ideas only, credited here |
| 8 | Microsoft Writing Style Guide: Brand voice | Microsoft | [learn.microsoft.com/style-guide](https://learn.microsoft.com/style-guide) | © Microsoft; ideas only |
| 9 | Error-message guidelines, The four dimensions of tone of voice, A theory of user delight | Nielsen Norman Group | [Error messages](https://www.nngroup.com/articles/error-message-guidelines/), [Tone dimensions](https://www.nngroup.com/articles/tone-of-voice-dimensions/), [Delight](https://www.nngroup.com/articles/theory-user-delight/) | © NN/g; findings summarized |

Also looked at: the curated copy of the humanizer skill in Trail of Bits' [skills-curated](https://skills.sh/trailofbits/skills-curated/humanizer), which follows the same Wikipedia source and added nothing that changed this skill.

The companion skill [`react-native-ui-ux`](../react-native-ui-ux/SOURCES.md) credits the sources for layout, tokens, motion mechanics, accessibility APIs and performance.

## What came from each

1. **Humanizer (blader):** the core method of the "humanizer pass": mark tells, rewrite without adding facts, check aloud, then make it sound like a person. The grouped tell families (staging, rhythm by rule, inflation and borrowed authority, formatting by rule, chat and draft leftovers, writing for the wrong reader), adapted here from long-form prose to short UI strings and in-app AI replies. The reminder that removing tells is half the job.
2. **Apple HIG:** voice as a deliberate choice and tone matched to context (a fall alert versus a streak); be clear, action-oriented labels ("Send" over "Let's do it!"); consistent multi-step language ending in "Done"; avoid vague "we" in errors and avoid "Oops"; errors next to the problem with positive fixes; useful empty states that are temporary; settings described by their on state with a direct link; inclusive language, gender-neutral copy, varied representation, avoiding stereotypes and culture-specific assumptions, and caution with humor.
3. **Atlassian:** voice traits with a tone that shifts by situation and audience (more practical in errors, more prescriptive in onboarding, the "wink" only in calm success); delight sparingly and after trust; error message structure (short title, cause, action, specific one- or two-word verb CTA); don't invent causes; avoid "sorry" and "please" in routine errors; match urgency to severity.
4. **Shopify Polaris:** each voice trait paired with its failure mode; a situation-by-situation tone map (everyday tasks, learning, simple errors, acknowledging effort, motivating action, serious problems, new features, celebrations); don't assume or name emotions; don't call routine actions successes; don't take credit; don't promise outcomes; no dramatic words like "fatal" or "invalid"; apologize when at fault, within reason.
5. **Google Material communication:** concise without sounding robotic; "you" for the person and care with "my"; lead with the goal; progressive disclosure that never hides consequences; the tone map built on two spectrums; a joke in an error makes a frustrated user feel dismissed.
6. **Google Design expressive research:** evidence that color, shape, size, motion and containment used to point at key actions help people find them faster and are preferred across ages; and its cautions: don't break familiar patterns, context matters, some people prefer calm, and basic function comes first.
7. **Mailchimp:** voice stays the same while tone follows the reader's state of mind; plainspoken and genuine; humor only when it comes naturally, and a straight face when unsure; clarity over entertainment; no humor when someone may be upset; a mascot that doesn't talk.
8. **Microsoft:** warm and relaxed, crisp and clear, ready to lend a hand; get to the point, write for scanning, short everyday words and contractions; anticipate real needs and offer information at the right time.
9. **Nielsen Norman Group:** error-message visibility, communication and efficiency (near the cause, severity-matched, plain, no blame, no humor, preserve input, one-tap fixes); the four tone dials and evidence that tone measurably changes perceived friendliness; the needs ladder from functional to pleasurable, and deep delight over surface delight.

## Where the sources disagreed

- **"We" in errors.** Atlassian suggests "we" instead of "you" so errors don't blame the person; Apple suggests avoiding "we" because it is unclear who "we" is. This skill makes the problem itself the subject ("That code has expired", "Couldn't load messages") and keeps "we" for things the company really did.
- **Apologies.** Atlassian avoids "sorry" in errors; Shopify and NN/g apologize when the product is at fault and the failure is serious. This skill: no "sorry" for routine problems, one plain apology when the app is at fault and it cost the person something.
- **Humor.** Mailchimp and Microsoft welcome occasional, natural humor; Apple and NN/g warn it is subjective, hard to translate, and wrong in errors. This skill allows it only in calm, rare, low-stakes moments, never in errors, money, health, security or loss.
- **Celebration.** Atlassian and Microsoft encourage celebrating; Shopify warns against celebrating what people don't see as achievements. This skill celebrates rarely, specifically, once, and credits the person.

## Background

The "design for the worst moment" idea in `references/empathy-and-inclusion.md` reflects a principle widely associated with Eric Meyer and Sara Wachter-Boettcher's book *Design for Real Life* (2016). It is summarized from general knowledge, not from a source read for this skill.

## Licenses

- MIT: Humanizer (blader).
- CC BY 4.0: Google's Material communication codelab (credited above).
- CC BY-NC 4.0: Mailchimp Content Style Guide. Nothing is reproduced; ideas are credited above.
- All rights reserved or no stated license: Apple, Atlassian, Shopify, Microsoft, Google Design, Nielsen Norman Group. Nothing is reproduced; only ideas and findings are summarized in our own words, with credit.

This skill has no license of its own yet; the repository owner decides that. All trademarks belong to their owners; their mention here is for credit only and does not imply endorsement.
