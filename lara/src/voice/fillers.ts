/** What Claude says while the real answer is on its way, like a person would, so there is no dead air. */
const LINES = {
  /** After "yes", "go on", "no idea" */
  short: ["Okay.", "Alright.", "Sure.", "Right."],
  think: [
    "Okay, let me think.",
    "Hmm, let me think about that.",
    "Right, give me a second.",
    "On that part, let me think.",
    "Okay, one moment.",
    "Let me think that through.",
    "Hmm, okay.",
    "Alright, let me see.",
  ],
  look: ["Let me have a look.", "Let me check that.", "One second, I'm looking at it."],
  run: ["Let me run it and see.", "Let me try it out."],
  still: ["Still on it.", "Almost there.", "Just a little longer.", "Bear with me."],
} as const;

export type FillerKind = keyof typeof LINES;
export const ALL_FILLERS: string[] = Object.values(LINES).flat();

/** Deals the lines of a kind like cards: none comes back until all were used, nor twice in a row. */
export class Fillers {
  private decks = new Map<FillerKind, string[]>();
  private last = "";

  constructor(private random: () => number = Math.random) {}

  next(kind: FillerKind): string {
    let deck = this.decks.get(kind) ?? [];
    if (deck.length === 0) {
      deck = LINES[kind].filter((l) => l !== this.last);
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
    }
    this.last = deck.pop()!;
    this.decks.set(kind, deck);
    return this.last;
  }
}

/** The line that fits: what was said, what Claude is doing (the panel's tool line), how long it has been. */
export function fillerKind(question: string, tool: string | null, said: number): FillerKind {
  if (tool && /cli\.ts|--probe/.test(tool)) return "run";
  if (tool && said < 2) return "look";
  if (said > 0) return "still";
  return question.split(/\s+/).length <= 3 ? "short" : "think";
}
