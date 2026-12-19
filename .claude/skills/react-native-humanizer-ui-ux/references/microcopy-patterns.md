# Microcopy patterns

Patterns for the words that appear in a React Native app, from buttons to push notifications. Each pattern gives the structure, the common mistake, and a before → after. Visual and API details for these components are in the companion skill (`react-native-ui-ux`).

## Contents

1. Buttons and actions
2. Titles and headers
3. Errors
4. Empty states
5. Loading, progress and waiting
6. Success and confirmation
7. Destructive actions and alerts
8. Forms, labels and hints
9. Permission requests
10. Push notifications
11. Onboarding and new features
12. Paywalls, upgrades and cancellation
13. Settings
14. Offline and sync
15. Accessibility labels and announcements

## 1. Buttons and actions

- Start with a verb that says exactly what happens: "Book table", "Send invite", "Delete 3 photos".
- Keep it short (one to three words) but never vague. "OK", "Submit", "Yes", "Continue" fail when the screen has a consequence.
- Avoid clever labels. "Send" beats "Let's go!" and "Fire away".
- Keep the same verb through the states: "Publish" → "Publishing…" → "Published".
- Links say where they go: "See delivery options", not "Click here" or "Learn more" repeated five times on one screen (screen readers read link lists out of context).

| Before | After |
| --- | --- |
| "Submit" | "Create account" |
| "Yes" / "No" on a delete alert | "Delete" / "Cancel" |
| "Let's do it!" | "Start workout" |
| "Click here to view" | "View receipt" |

## 2. Titles and headers

- Name the place or the task in a few words, in the person's terms: "Payment methods", not "Billing configuration".
- Do not repeat the title in the first line of the body.
- Empty-state, error and alert titles state the situation plainly, without shouting: "No connection", not "ERROR!" or "Oh no!".

## 3. Errors

Structure: **what happened → why (if known and useful) → what to do now**. Show it next to the cause, in the same voice as the rest of the app.

- Make the problem the subject, never the person: "That password is too short" → better still, the fix: "Use at least 8 characters."
- Say how to fix it, positively: "Use only letters for your name", not "Don't use numbers or symbols".
- Match weight to severity: inline text under a field for small issues, a banner for screen-level problems, an alert only when the person must decide something now.
- Keep what they typed. Never clear a form because one field failed.
- If you do not know the cause, do not invent one. Say it didn't work and offer the next step: "Couldn't save your changes. Check your connection and try again."
- Never show raw codes, stack traces or JSON. If support needs a code, put it below the human message: "Error code: 4012".
- No "Oops!", "Uh-oh", "Whoops", or jokes. No "please" on a required fix (it makes it sound optional). No "sorry" for routine errors.
- When the app is at fault and it cost the person time, money or data, apologize once, plainly, and say what happens next: "Sorry, your order didn't go through because of a problem on our side. You weren't charged. Try again in a few minutes."
- If many people hit the same error, the fix is the design, not better words.

| Before | After |
| --- | --- |
| "Invalid email." | "Enter an email like name@example.com." |
| "Error 500: Request failed." | "Couldn't load your trips. Pull down to try again." |
| "Oops! Something went wrong 😅" | "Couldn't send your message. Tap to retry." |
| "You entered the wrong OTP." | "That code didn't match. Check the latest SMS or get a new code." |
| "Authentication failed." | "Face ID didn't recognize you. Try again or use your passcode." |

React Native: put field errors in a `Text` under the input, link them for screen readers (`accessibilityLabel` on the input that includes the error, or announce on submit), and focus the first invalid field.

## 4. Empty states

An empty screen is a beginning, not a dead end.

- Say what will appear here and how to get it. Offer one primary action.
- Different empties need different words:
  - **First use:** invite. "No trips yet. Plan one and it will show up here." [Plan a trip]
  - **Cleared by the person:** acknowledge, quietly. "You're all caught up."
  - **No search results:** help them search again. "No results for "blue kurta". Check the spelling or try a broader word."
  - **Filtered to nothing:** show the way out. "No orders match these filters." [Clear filters]
  - **No access or not available:** explain and offer the path. "Ask the owner to share this list with you."
- An illustration can add warmth on first-use empties; keep it small, on-brand, and decorative (hidden from screen readers). No emoji as the illustration.
- Empty states are temporary, so never put crucial information there.
- Do not show the empty state while data is still loading. That is the companion skill's four-state rule.

## 5. Loading, progress and waiting

- Fast (under a second): no words at all. Skeletons or nothing.
- Slower: say what is happening, in the same verb as the action. "Saving…", "Uploading 3 of 12…", "Checking availability…".
- Long or uncertain: give progress or an estimate you can stand behind, and let people leave: "This can take a minute. We'll notify you when it's ready."
- Rotating "funny" loading lines get old by the third visit. Use them only on rare, long waits (first-time setup, a big export), and never on a screen people see daily.
- Never claim done before the server confirms. Optimistic UI is fine; optimistic words are not, unless you handle the rollback with a clear message.

## 6. Success and confirmation

- Routine actions: the past tense of the verb, and nothing else. "Saved", "Copied", "Sent to Priya". A toast, a checkmark, or an inline change is enough.
- Meaningful actions: say what happened and where to find it. "Booking confirmed. Your ticket is in Trips."
- Celebrations: rare and earned. See `personality-and-delight.md`.
- Thank people when they gave you something (feedback, a review, a referral), not for routine taps.
- Offer undo instead of a confirmation for routine, reversible actions: "Archived. Undo".

React Native: Android has `ToastAndroid` for short confirmations; iOS has no native toast, so use an in-app banner or inline change. Either way, announce it with `AccessibilityInfo.announceForAccessibility` using the same text.

## 7. Destructive actions and alerts

- Use a native alert (`Alert.alert`) only when the person must decide now and the action is uncommon or irreversible. For routine deletes, prefer undo.
- Title: the question, with the object. "Delete "Goa trip"?" Body: the consequence, if not obvious. "This also deletes its 24 photos. You can't undo this."
- Buttons: the verb and "Cancel". Mark the destructive one with `style: 'destructive'` and the safe one with `style: 'cancel'`.

```ts
Alert.alert(
  `Delete "${trip.name}"?`,
  "This also deletes its photos. You can't undo this.",
  [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: deleteTrip },
  ],
);
```

- No double negatives ("Are you sure you don't want to not save?"), no "Are you sure?" as the whole title, no guilt ("Do you really want to abandon your progress?").
- Before discarding unsaved work: "Discard changes?" with "Discard" and "Keep editing".

## 8. Forms, labels and hints

- Labels are short nouns above the field: "Email", "Phone number". Placeholders are examples ("name@example.com"), not labels.
- Ask only for what you need, and say why when it is not obvious: "Phone number (for delivery updates only)".
- Mark the rare optional field "(optional)" instead of starring every required one.
- Don't force names into "First name / Last name". Many people have one name, several names, or family names first. A single "Full name" plus an optional "What should we call you?" works across cultures.
- Helper text prevents errors: "At least 8 characters, with a number".
- Validate on blur or submit, not on every keystroke. Don't show an error before the person had a chance to finish.

## 9. Permission requests

People decide in a second, so lead with their benefit.

- Ask in context, right before the feature needs it, after a short in-app explanation (a primer) the person can decline without triggering the system prompt.
- The system purpose string completes the sentence "The app wants to use your camera because…". Be specific and honest.

```jsonc
// app.json (Expo)
{
  "expo": {
    "plugins": [
      ["expo-camera", {
        "cameraPermission": "Allow camera access to scan receipts and add them to your expenses."
      }],
      ["expo-location", {
        "locationWhenInUsePermission": "Allow location to show restaurants near you."
      }]
    ]
  }
}
```

| Before | After |
| --- | --- |
| "This app needs access to your camera." | "Allow camera access to scan receipts and add them to your expenses." |
| "Enable notifications for the best experience!" | "Get a reminder 30 minutes before each class." |
| "Location required." | "Allow location to show restaurants near you. You can still search by area without it." |

- If they say no, keep the app useful, and explain the path back in plain words with a button that opens settings (`Linking.openSettings()`), not a set of instructions.
- On Android, `PermissionsAndroid.request` accepts a `rationale` with a title, message and button labels. Write them in the same voice.

## 10. Push notifications

A notification interrupts someone's life. Earn it.

- Lead with the news, not the app name (the system shows it already): "Your order is out for delivery", not "Foodly: Update!".
- Personal and specific beats generic: "Asha replied to your comment", not "You have a new notification".
- Be useful at that moment. If it can wait, batch it.
- No clickbait, fake urgency or guilt ("Your streak will DIE tonight 😱", "We miss you!"). A gentle, honest reminder is fine: "Your streak ends at midnight. A 5-minute lesson keeps it going."
- Tapping it should open the exact place it talks about.
- Respect quiet hours and give fine-grained settings by type, in human words ("Order updates", "Offers and deals").

## 11. Onboarding and new features

- Get people to their first useful moment fast. Ask for sign-up, permissions and profile details when they become useful, not all on screen one.
- Each onboarding screen: one idea, said as a benefit, with a way to skip.
- Explain why before asking for effort: "Add your usual stops so you can book a ride in one tap."
- New features: say what changed for the person, briefly, and let them dismiss or try it later ("Not now"). Do not assume they wanted the change.
- Don't promise easy ("Just a few simple steps!"). Show it, and let them judge.

## 12. Paywalls, upgrades and cancellation

Money moments decide whether people trust the app.

- Say plainly what they get, what it costs, how often they pay, and when the trial ends. "₹149/month after a 7-day free trial. Cancel anytime in Settings."
- Make the free or "Not now" choice a real, visible button with neutral words. No confirmshaming, no tiny grey "X" in a corner.
- No fake timers, fake scarcity or invented discounts. No invented reviews or user counts.
- Cancellation is as easy to find as sign-up, and uses neutral words: "Cancel subscription", then a clear summary of what changes and when. One honest offer is fine; a maze of "Are you sure?" screens is not.
- Before a renewal or charge, tell people in advance in plain words.

## 13. Settings

- Label each setting by what it does, in the person's words: "Download over Wi-Fi only", not "Network constraints".
- When the label is not enough, describe what happens when it is on. People infer the off state.
- For anything sensitive (privacy, sharing, deletion), say exactly who sees what and what happens to the data.
- When you need someone to change a setting, give them a button that goes there, not directions.

## 14. Offline and sync

- Say what still works: "You're offline. You can keep writing, and we'll sync when you're back online."
- Show stale data with a quiet timestamp in human time ("Updated 5 min ago") rather than replacing it with an error.
- When something did not sync, say which item and what to do: "2 notes haven't synced yet. They'll upload when you reconnect."

## 15. Accessibility labels and announcements

Screen reader users hear your copy without the visuals, so it has to stand on its own.

- Labels say what a control does, in the app's voice: "Delete photo", "Play preview of Dil Se", not "Trash icon", "Button", "Image".
- Don't put the role in the label ("Save button"); `accessibilityRole` already says it.
- Group a row into one readable sentence: "Asha Rao, 3 unread messages, 10:42 AM".
- Use human time and numbers in labels, not raw values ("2 minutes ago", not "2026-12-14T10:40:00Z").
- Announce results that appear silently (saved, failed, new message) with `AccessibilityInfo.announceForAccessibility`, using the same words as the screen.
- Decorative illustrations and celebration animations are hidden from assistive tech, with the meaning carried by text.
