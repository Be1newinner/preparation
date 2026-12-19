# Personality and delight

Personality is what makes an app feel like someone made it. Delight is the small, positive surprise of something working better or more kindly than expected. Both are earned: they only land when the app already works well. A charming animation on a screen that loses your data makes things worse, not better.

The mechanics of motion, springs, haptics and reduced motion are in the companion skill's `references/motion-and-gestures.md`. This file decides when a moment deserves personality, and what kind.

## Contents

1. Earn it first: the needs ladder
2. Deep delight before surface delight
3. Where personality belongs (and where it doesn't)
4. Celebrations
5. Playful copy
6. Mascots, illustrations and sound
7. Expressive visual moments
8. Haptics with meaning
9. Respecting people who want calm
10. React Native recipes

## 1. Earn it first: the needs ladder

Delight sits on top of a stack. Each level needs the ones below it.

1. **Functional:** it does something useful.
2. **Reliable:** it works every time.
3. **Usable:** people can find and do things without effort.
4. **Pleasurable:** only now do personality and delight register as positive.

Before adding a flourish, check the lower levels on that screen. If there is a known bug, a confusing step, or a slow load, fix that first. People remember frustration more strongly than charm, and a playful touch on a broken flow reads as the app not taking their problem seriously.

## 2. Deep delight before surface delight

- **Surface delight** is local: a fun animation, a witty line, a nice illustration, a sound. It is cheap to add, easy to overdo, and wears out with repetition.
- **Deep delight** is the feeling that the whole app understands you: the right default is already selected, the form remembered your address, the app handled the edge case you feared, the thing you wanted is one tap away. It is harder to build and lasts much longer.

Prefer deep delight. Examples a React Native app can usually afford:

- Remember the last choice (payment method, delivery address, filter) and preselect it.
- Pre-fill from the system: one-time codes (`textContentType="oneTimeCode"`, `autoComplete="sms-otp"`), contacts, autofill.
- Keep drafts. Restore scroll position. Undo instead of "Are you sure?".
- Anticipate: offer "Reorder" on a past order, "Same as last week" on a recurring booking.
- Say the useful thing nobody asked for: "Your passport expires in 3 months" before booking an international flight.

## 3. Where personality belongs (and where it doesn't)

Frequency and stakes decide. Use more personality where moments are rare and low-stakes; less where they are frequent or serious.

| Moment | Personality |
| --- | --- |
| First-run onboarding, first success | Yes, a little. It sets the relationship. |
| Meaningful milestones (first booking, goal, anniversary) | Yes, genuine and specific. |
| First-use empty states | Yes, gentle: a small illustration, a warm sentence. |
| Long, rare waits (initial sync, big export) | Optional: a friendly line or progress story. |
| Routine screens people use daily | Almost none. Quiet, fast, consistent. |
| Errors, warnings, payments, security, health, loss | None. Calm and plain. |

Spend boldness in one or two places per app. If everything is special, nothing is.

## 4. Celebrations

- Celebrate what the person sees as an achievement, not what the business wants (completing a purchase is the business's win).
- Be specific: "100 days in a row" or "You finished Book 3" beats "Awesome job!".
- Make it short, skippable, and never in the way of the next action. The primary button is reachable immediately.
- Show it once per achievement. Don't replay it on every visit.
- Credit the person, not the app: "You did it", not "We did it".
- Pair the visual with text (announced to screen readers) and an optional success haptic. The animation is decoration; the words carry the meaning.

## 5. Playful copy

- Humor works only when it is natural, kind, and quick. When unsure, keep a straight face.
- Never joke in errors, warnings, money, health, security or loss. A joke in an error makes a frustrated person feel dismissed.
- Repeated jokes stop being jokes. A line seen daily should be plain. Rotate playful lines or show them once.
- Humor must not hide meaning. The clear part comes first; the wink, if any, after.
- Avoid humor that depends on culture, slang, or a specific language pun unless translators can replace it.
- Self-deprecating or overfamiliar humor ("Our bad, we're the worst lol") undermines trust in apps people rely on.

## 6. Mascots, illustrations and sound

- **Illustrations** can add warmth to empty states, onboarding and rare moments. Keep a consistent style, use the app's tokens for color, provide a dark-mode version, and hide them from screen readers when decorative. Don't put essential information inside an image.
- **Mascots** work when the brand is built around one and the character is used with restraint. Let it appear and react; let the app's text speak. A mascot that talks in errors makes problems feel trivial.
- **Sound** is rare in apps and should stay so: off when the device is silent, never on routine actions, and always optional.
- **No emoji as icons or illustrations.** Use the icon set or a designed illustration.

## 7. Expressive visual moments

Google's research behind Material 3 Expressive (46 studies, 18,000+ participants) found that well-used color, shape, size, motion and containment helped people find key actions up to four times faster, and that most people, across ages, preferred the expressive versions. It also found limits worth following:

- Expression should point at what matters: make the key action bigger and clearer, group related items, give one element a distinctive shape. Expression that is only decoration does not help.
- Don't break familiar patterns for style. Removing text labels from actions, or replacing a clear list with a loose art grid, reduced usability in the same research.
- Context matters: what suits a music or social app may not suit banking or health.
- A real minority prefers calmer designs. Start from what your users need and test.

For a React Native app: one expressive element per screen (a larger primary action, a distinctive shape on a hero card, a signature color moment) on top of platform-native structure.

## 8. Haptics with meaning

Haptics add a physical, human feeling when they mirror what happened.

- Success haptic on a meaningful completion (payment done, goal reached), warning on a blocked action, light selection feedback on pickers and toggles.
- Never on every tap, never on scroll, never as the only feedback.
- Follow the companion skill's timing rules (same frame as the visual, once per action).

## 9. Respecting people who want calm

- Respect the system's Reduce Motion setting: replace celebrations with a simple fade or a static state plus text, don't remove the feedback entirely.
- Offer settings to turn off sounds, celebrations, and streak or gamification nudges when the app uses them.
- Don't build personality on interruptions: no surprise modals, no interstitial jokes between the person and their task.

## 10. React Native recipes

A celebration that respects reduced motion, plays once, and carries meaning in text:

```tsx
import { AccessibilityInfo, Text, View } from 'react-native';
import { useEffect } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import LottieView from 'lottie-react-native';
import * as Haptics from 'expo-haptics';

export function GoalReached({ days, onDone }: { days: number; onDone: () => void }) {
  const reduceMotion = useReducedMotion();
  const message = `${days} days in a row. That's your longest streak.`;

  useEffect(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  return (
    <View>
      {!reduceMotion && (
        <LottieView
          source={require('../assets/streak.json')}
          autoPlay
          loop={false}
          style={{ width: 160, height: 160 }}
          accessible={false}
          importantForAccessibility="no-hide-descendants"
        />
      )}
      <Text accessibilityRole="header">{message}</Text>
      {/* Primary action is visible and tappable immediately, not after the animation */}
    </View>
  );
}
```

Showing a celebration only once per achievement:

```ts
import AsyncStorage from '@react-native-async-storage/async-storage';

export async function shouldCelebrate(id: string) {
  const key = `celebrated:${id}`;
  if (await AsyncStorage.getItem(key)) return false;
  await AsyncStorage.setItem(key, '1');
  return true;
}
```

A first-use empty state with warmth and one action:

```tsx
<EmptyState
  illustration={<TripsIllustration accessible={false} />}
  title="No trips yet"
  body="Plan a trip and your tickets and bookings will live here."
  action={{ label: 'Plan a trip', onPress: openPlanner }}
/>
```

Use the component and tokens from the app's design system; the example shows the content, not the styling.
