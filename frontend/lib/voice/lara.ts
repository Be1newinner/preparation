/** The voice assistant's name, the words that call it, its spoken commands, and how it says hello. */
export const ASSISTANT_NAME = "Lara";
const STUDENT_NAME = "Vijay";

// The ways speech recognition writes "Lara": Laura, Clara, Lahra, Lera, "La ra"…
const NAME = "(?:[ck]?l(?:a+|e+|o|au|ah|ar)h?r+(?:a+h?|o)|la ?ra|lada)";
const HEY = "(?:hey|hay|hi|hello|ok|okay)";

const CALL = new RegExp(`^\\W*(?:(?:${HEY}|he|hail|hate|a|ay|eh|yo)\\W+${NAME}\\b[\\s\\p{P}]*)+`, "iu");
const CALLS: RegExp[] = [
  new RegExp(`(?:^|\\W)${HEY}\\W+${NAME}\\W*$`, "iu"), // at the end of other talk
  new RegExp(`^\\W*(?:\\w+\\W+)?${NAME}\\W*$`, "iu"), // the name with at most one word before it
  // "hey" and one more word that starts like the name: a badly heard "Lara"
  /^\W*(?:hey|hay|hi|hello)\W+(?!(?:later|lady|ladies|let|lets|less|left|leave|learn|level|last|look|long|love)\b)[ckg]?l[aeo]\w{2,4}\W*$/iu,
];

/** "Hey Lara, what's next?" → { question: "what's next?" }; null = not calling Lara. */
export function matchWake(transcript: string): { question: string } | null {
  const call = CALL.exec(transcript);
  if (call) return { question: transcript.slice(call[0].length).trim() };
  return CALLS.some((r) => r.test(transcript)) ? { question: "" } : null;
}

/** "Good morning, Vijay." by the clock of this device. */
export function greetingFor(now = new Date()): string {
  const h = now.getHours();
  const part = h >= 4 && h < 12 ? "morning" : h >= 12 && h < 17 ? "afternoon" : "evening";
  return `Good ${part}, ${STUDENT_NAME}.`;
}

export type VoiceCommand = "sleep" | "wait" | "continue";

const WAIT = "(?:wait|stop|pause|hold on|hang on|(?:wait )?(?:one|a|just a) (?:sec|second|minute|moment))";
const CONTINUE = "(?:continue|carry on|go on|keep going|resume)";
const only = (words: string) => new RegExp(`^(?:${NAME} )?${words}(?: ${words})*(?: ${NAME})?$`);
const COMMANDS: [VoiceCommand, RegExp[]][] = [
  // Whisper may write "LaraSleep". At the end of a sentence too: the microphone can catch Lara's own last words first
  ["sleep", [new RegExp(`\\b${NAME} ?(?:s )?(?:go to )?sleep$`), new RegExp(`^(?:go to )?sleep ${NAME}$`), /^(?:go to )?sleep(?: now)?$/]],
  ["wait", [only(WAIT), new RegExp(`\\b(?:${NAME} ?wait|wait ${NAME}|wait wait|(?:ok|okay|no) wait)$`)]],
  ["continue", [only(CONTINUE), new RegExp(`\\b${NAME} ?continue$`)]],
];

const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** "Lara, sleep" / "wait wait" / "continue Lara". Only when that is all that was said: "wait, why is it O(n)?" is a question. */
export function voiceCommand(transcript: string): VoiceCommand | null {
  const said = plain(transcript)
    .replace(/^(?:(?:ok|okay|hey|no|please|alright) )+/, "")
    .replace(/ please$/, "");
  return COMMANDS.find(([, patterns]) => patterns.some((p) => p.test(said)))?.[0] ?? null;
}

/**
 * A few words the student said while Lara was speaking (`saying`): do they mean stop? Looser than a
 * command, because the start of it may be her own voice, picked up by the microphone.
 */
export function cutIn(transcript: string, saying: string): "sleep" | "wait" | null {
  const said = plain(transcript);
  // Three words or more that are all hers: the microphone heard her, not the student
  if (!said || (said.split(" ").length >= 3 && ` ${plain(saying)} `.includes(` ${said} `))) return null;
  const command = voiceCommand(transcript);
  if (command === "sleep" || command === "wait") return command;
  if (/^(?:(?:no|ok|okay|hey|but) )*(?:stop|wait|hold on|hang on|pause|one (?:sec|second|minute)|just a (?:sec|second|minute)|sorry|excuse me)\b/.test(said)) return "wait";
  return /\b(?:wait|stop|hold on|hang on|pause)$/.test(said) ? "wait" : null;
}
