/**
 * Splits a reply, while it is still streaming in, into what the voice chat says and what it shows:
 * prose becomes sentences to read aloud; fenced code blocks (code, output, Mermaid) and tables
 * become pop-ups. The reply itself is saved unchanged, so Ask Lara shows it as normal markdown.
 */
export type SpeechPart = { type: "say"; text: string } | { type: "show"; title: string; markdown: string };

const MAX_SENTENCE = 280; // Kokoro takes ~500 phonemes at a time; shorter also starts sooner
const FENCE = /^\s*(`{3,}|~{3,})\s*([\w+-]*)/;
const ABBREVIATION = /(?:\b(?:e\.g|i\.e|vs|etc|approx|no|fig)|^\s*\d+)\.$/i;

function titleFor(lang: string): string {
  const l = lang.toLowerCase();
  if (l === "mermaid") return "Diagram";
  if (["", "text", "txt", "console", "output", "log", "plaintext"].includes(l)) return "Output";
  if (["bash", "sh", "shell"].includes(l)) return "Commands";
  const names: Record<string, string> = { ts: "TypeScript", typescript: "TypeScript", tsx: "TypeScript", js: "JavaScript", javascript: "JavaScript", json: "JSON", sql: "SQL", css: "CSS", html: "HTML" };
  return names[l] ?? "Code";
}

/** Markdown → the words to say ("" when nothing is left). */
export function toSpokenText(md: string): string {
  const text = md
    .replace(/^\s*(?:#{1,6}\s+|>\s?|[-*+]\s+(?:\[[ x]\]\s+)?|\d+[.)]\s+)+/i, "")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/https?:\/\/\S+/g, "the link")
    .replace(/[`$]|\*\*|__|~~/g, "")
    .replace(/(^|\s)[*_](\S[^*_]*)[*_](?=\W|$)/g, "$1$2")
    .replace(/\p{Extended_Pictographic}|\uFE0F/gu, "")
    .replace(/\s*(?:→|->|=>)\s*/g, " to ")
    .replace(/\s+/g, " ")
    .trim();
  return /[\p{L}\p{N}]/u.test(text) ? text : "";
}

/** Index just after the first finished sentence in `s`, or -1. The sentence must be followed by a space. */
function sentenceEnd(s: string): number {
  for (const m of s.matchAll(/[.!?…:;]["')*_`]*(?=\s)/g)) {
    const end = m.index + m[0].length;
    if (/[:;]/.test(m[0]) && end < 40) continue; // don't chop "Note: …" into a one-word sentence
    if (!ABBREVIATION.test(s.slice(0, m.index + 1))) return end;
  }
  if (s.length <= MAX_SENTENCE) return -1;
  const space = s.lastIndexOf(" ", MAX_SENTENCE);
  return space > 0 ? space : MAX_SENTENCE;
}

export class SpeechSplitter {
  private buffer = "";
  private midLine = false; // the start of this line was already said, so it can't open a block
  private fence: { mark: string; lang: string; lines: string[] } | null = null;
  private table: string[] = [];

  constructor(private emit: (part: SpeechPart) => void) {}

  push(delta: string) {
    this.buffer += delta;
    let i;
    while ((i = this.buffer.indexOf("\n")) >= 0) {
      const line = this.buffer.slice(0, i).replace(/\r$/, "");
      this.buffer = this.buffer.slice(i + 1);
      this.line(line);
      this.midLine = false;
    }
    // An unfinished line: say its finished sentences now, unless it may be the start of a block
    if (this.fence || (!this.midLine && /^\s*(?:$|[`~|])/.test(this.buffer))) return;
    this.endTable();
    this.buffer = this.sentences(this.buffer);
  }

  /** The reply is complete: whatever is left. An unclosed code block is still shown. */
  end() {
    if (this.buffer) this.line(this.buffer);
    this.buffer = "";
    this.midLine = false;
    this.endFence();
    this.endTable();
  }

  private line(line: string) {
    if (this.fence) {
      const close = line.trim();
      const { mark } = this.fence;
      if (close.length >= mark.length && close === mark[0].repeat(close.length)) this.endFence();
      else this.fence.lines.push(line);
      return;
    }
    const open = this.midLine ? null : FENCE.exec(line);
    // "```code``` on one line" is inline code, not a block
    if (open && !line.slice(line.indexOf(open[1]) + open[1].length).includes("`")) {
      this.endTable();
      this.fence = { mark: open[1], lang: open[2], lines: [] };
      return;
    }
    if (!this.midLine && /^\s*\|/.test(line)) {
      this.table.push(line);
      return;
    }
    this.endTable();
    this.say(this.sentences(line));
  }

  /** Says every finished sentence in `text`; returns the rest. */
  private sentences(text: string): string {
    let i;
    while ((i = sentenceEnd(text)) >= 0) {
      this.say(text.slice(0, i));
      text = text.slice(i);
      this.midLine = true;
    }
    return text;
  }

  private say(md: string) {
    const text = toSpokenText(md);
    if (text) this.emit({ type: "say", text });
  }

  private endFence() {
    if (!this.fence) return;
    const { mark, lang, lines } = this.fence;
    this.fence = null;
    if (lines.some((l) => l.trim())) this.emit({ type: "show", title: titleFor(lang), markdown: [mark + lang, ...lines, mark].join("\n") });
  }

  private endTable() {
    const rows = this.table;
    this.table = [];
    if (rows.length > 1) this.emit({ type: "show", title: "Table", markdown: rows.join("\n") });
    else if (rows.length) this.say(rows[0].replaceAll("|", " "));
  }
}
