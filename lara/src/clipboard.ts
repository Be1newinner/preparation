/**
 * Lets Lara see what the student copied when they ask about their code without giving it ("how is
 * my code?"). The clipboard is read only for such a question, and what is in it is shared only if it
 * looks like code, or if they named the clipboard themselves: it may hold a password.
 */
const NAMED = /\bclipboard\b|\b(?:i|i've|i have|i just|just|have|what's|code|text) copied\b|\bcopied (?:code|text|it|this|solution)\b/i;
const MY_CODE = /\b(?:my|this) (?:[\w-]+ ){0,3}(?:code|solution|implementation|function|program|class|component|snippet)\b/i;
const MAX_CHARS = 14_000; // a message holds 20,000

/** "named" = the clipboard itself, "code" = their code; null = the question isn't about either, or has the code in it. */
export function clipboardIntent(question: string): "named" | "code" | null {
  if (question.includes("```") || question.trim().split("\n").length > 3) return null;
  return NAMED.test(question) ? "named" : MY_CODE.test(question) ? "code" : null;
}

const CODE_SIGNS = [
  /[{};]\s*(?:\/\/.*)?$/m,
  /=>|[!=]==|\+\+|&&|\|\|/,
  /^\s*(?:export |async |public |private |static )*(?:function|const|let|var|class|interface|type|import|def|return|for|while|if|elif|else|from|#include)\b/m,
  /\w\([^()\n]*\)/,
  /\w\[[^\]\n]+\]/,
  /^\s*[\w.]+(?::\s*[\w<>[\]]+)?\s*[-+*/]?=\s*\S/m,
];

export function looksLikeCode(text: string): boolean {
  return text.trim().length >= 20 && CODE_SIGNS.filter((r) => r.test(text)).length >= 3;
}

/** A markdown code block that code fences inside the text can't close. */
export function fenced(text: string, language = ""): string {
  const longest = Math.max(2, ...(text.match(/`+/g) ?? []).map((t) => t.length));
  const fence = "`".repeat(longest + 1);
  return `${fence}${language}\n${text}\n${fence}`;
}

export type ClipboardNote = { note: string; /** The shared text, when there is any */ shared?: string };

/** What to add to the question. `before` = what this chat was already given. */
export function clipboardNote(intent: "named" | "code", clip: string | null, before: string | null): ClipboardNote {
  if (clip === null) return { note: "(The app couldn't read my clipboard. The dashboard must be allowed to, and be the active window.)" };
  const text = clip.trim();
  if (!text) return { note: "(The app looked in my clipboard: it holds no text.)" };
  if (intent === "code" && !looksLikeCode(text)) return { note: "(The app looked in my clipboard: there is no code in it.)" };
  if (text === before) return { note: "(My clipboard still holds the same text as before.)", shared: text };
  const cut = text.length > MAX_CHARS;
  return {
    note: `From my clipboard${cut ? ` (only the first ${MAX_CHARS} characters)` : ""}:\n${fenced(cut ? text.slice(0, MAX_CHARS) : text)}`,
    shared: text,
  };
}

/** The clipboard's text; null = not allowed, or this window isn't the active one. */
export async function readClipboard(): Promise<string | null> {
  try {
    const desktop = window.electronAPI?.readClipboard;
    if (desktop) return await desktop();
    // The first time, the browser asks for permission: don't keep the question waiting for ever
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 10_000));
    return await Promise.race([navigator.clipboard.readText(), timeout]);
  } catch {
    return null;
  }
}
