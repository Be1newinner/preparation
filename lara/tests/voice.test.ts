import { describe, expect, it } from "vitest";
import { SpeechSplitter, toSpokenText, type SpeechPart } from "@/lib/voice/speech-splitter";
import { BargeIn, type BargeEvent } from "@/lib/voice/barge-in";
import { ALL_FILLERS, fillerKind, Fillers } from "@/lib/voice/fillers";
import { cutIn, greetingFor, matchWake, voiceCommand } from "@/lib/voice/lara";
import { findDestination } from "@/lib/voice/navigate";
import { LiveTranscript, patienceMs } from "@/lib/voice/live-transcript";
import { TurnDetector, type TurnEvent } from "@/lib/voice/turn-detector";
import { cleanTranscript } from "@server/features/voice/voice.service";

/** The same reply cut into chunks of every size must split the same way. */
function split(md: string, size: number): SpeechPart[] {
  const parts: SpeechPart[] = [];
  const s = new SpeechSplitter((p) => parts.push(p));
  for (let i = 0; i < md.length; i += size) s.push(md.slice(i, i + size));
  s.end();
  return parts;
}

const REPLY = `Your cache evicts the **wrong** node. Look at \`evict\`, e.g. line two:

\`\`\`typescript
const n = this.head; // oldest. Not newest.

| not | a table |
\`\`\`
Then I ran it. Here is the output:
\`\`\`text
size: 2
\`\`\`
| step | head |
|---|---|
| 1 | A |

What should it be?`;

describe("speech splitter", () => {
  it.each([1, 2, 3, 7, 50, 10_000])("says prose and shows blocks, in order (chunks of %i)", (size) => {
    const parts = split(REPLY, size);
    expect(parts.map((p) => (p.type === "say" ? p.text : p.title))).toEqual([
      "Your cache evicts the wrong node.",
      "Look at evict, e.g. line two:",
      "TypeScript",
      "Then I ran it.",
      "Here is the output:",
      "Output",
      "Table",
      "What should it be?",
    ]);
    expect(parts[2]).toMatchObject({ markdown: "```typescript\nconst n = this.head; // oldest. Not newest.\n\n| not | a table |\n```" });
  });

  it("says a finished sentence before the line is complete", () => {
    const said: SpeechPart[] = [];
    new SpeechSplitter((p) => said.push(p)).push("Good. Now the next");
    expect(said).toEqual([{ type: "say", text: "Good." }]);
  });

  it("shows a block that was never closed, and caps very long sentences", () => {
    expect(split("```js\nx()", 3)).toEqual([{ type: "show", title: "JavaScript", markdown: "```js\nx()\n```" }]);
    const long = split("word ".repeat(300), 11);
    expect(long.length).toBeGreaterThan(3);
    for (const p of long) if (p.type === "say") expect(p.text.length).toBeLessThanOrEqual(600);
  });

  it("strips markdown but keeps code identifiers", () => {
    expect(toSpokenText("- See [the page](http://localhost:9121/dsa) for `in_mem_cache` → *done* ✅")).toBe("See the page for in_mem_cache to done");
    expect(toSpokenText("---")).toBe("");
  });
});

describe("turn detector", () => {
  const MS = 64;
  const feed = (d: TurnDetector, rms: number, ms: number) => {
    const events: TurnEvent[] = [];
    for (let t = 0; t < ms; t += MS) events.push(d.push(rms, MS));
    return events.filter(Boolean);
  };

  it("starts on speech, survives a thinking pause, ends after a long one", () => {
    const d = new TurnDetector();
    expect(feed(d, 0.003, 1000)).toEqual([]);
    expect(feed(d, 0.1, 1000)).toEqual(["start"]);
    expect(feed(d, 0.003, 2500)).toEqual([]);
    expect(feed(d, 0.1, 1000)).toEqual([]);
    expect(feed(d, 0.003, 3300)).toEqual(["end"]);
  });

  it("ends sooner once the sentence is known to be finished, unless they go on talking", () => {
    const d = new TurnDetector();
    feed(d, 0.003, 1000);
    feed(d, 0.1, 1000);
    d.endAfterMs = 1100;
    expect(feed(d, 0.003, 700)).toEqual([]);
    feed(d, 0.1, 200); // went on: back to the patient default
    expect(feed(d, 0.003, 1500)).toEqual([]);
  });

  it("ignores clicks, and steady noise never holds a turn open", () => {
    const d = new TurnDetector();
    feed(d, 0.003, 1000);
    expect(feed(d, 0.2, 64)).toEqual([]);
    feed(d, 0.003, 500);
    expect(feed(d, 0.2, 192)).toEqual(["start"]);
    expect(feed(d, 0.003, 3300)).toEqual(["discard"]);
    // A fan switches on: at most one turn, which closes by itself
    expect(feed(d, 0.05, 10_000).length).toBeLessThanOrEqual(2);
    expect(d.speaking).toBe(false);
    // and speech over the fan is still heard
    expect(feed(d, 0.25, 500)).toEqual(["start"]);
  });
});

describe("transcript clean-up", () => {
  it("drops what Whisper writes for noise", () => {
    expect(cleanTranscript(" [BLANK_AUDIO]")).toBe("");
    expect(cleanTranscript(" (wind blowing) .")).toBe("");
    expect(cleanTranscript(" Two pointers [noise] work.")).toBe("Two pointers work.");
  });
});

describe("live transcript", () => {
  const slice = new Float32Array(1024);
  const tick = () => new Promise((r) => setTimeout(r));
  const setup = () => {
    const calls: number[] = [];
    const heard: [string, boolean][] = [];
    const t = new LiveTranscript(
      async (s) => {
        calls.push(s.length);
        return `text${s.length}`;
      },
      (text, complete) => heard.push([text, complete])
    );
    return { t, calls, heard };
  };

  it("transcribes at the first short pause, and the end of the turn reuses it", async () => {
    const { t, calls, heard } = setup();
    for (let i = 0; i < 20; i++) t.push(slice, 0);
    for (let q = 64; q <= 1100; q += 64) {
      t.push(slice, q);
      await tick();
    }
    expect(calls).toEqual([25]);
    expect(heard).toEqual([["text25", true]]);
    expect(await t.finish()).toBe("text25");
    expect(calls.length).toBe(1);
  });

  it("refreshes the subtitle during non-stop talk, and finish() covers the rest", async () => {
    const { t, calls } = setup();
    for (let i = 0; i < 100; i++) {
      t.push(slice, 0);
      await tick();
    }
    expect(calls).toEqual([40, 80]);
    expect(await t.finish()).toBe("text100");
  });

  it("cuts a long answer into segments at pauses", async () => {
    const { t, calls } = setup();
    for (const talk of [200, 50]) {
      for (let i = 0; i < talk; i++) t.push(slice, 0);
      for (let q = 64; q <= 700; q += 64) {
        t.push(slice, q);
        await tick();
      }
    }
    expect(await t.finish()).toMatch(/^text20\d text\d\d$/);
    expect(calls.at(-1)).toBeLessThan(100); // only the second segment, not the whole answer
  });

  it("waits longer when the sentence isn't finished", () => {
    expect(patienceMs("Use a hash map.")).toBeLessThan(patienceMs("Use a hash map"));
    for (const t of ["I'd use a map because", "So, um...", "First the head and."]) expect(patienceMs(t)).toBe(3000);
    expect(patienceMs("")).toBe(0);
  });
});

describe("fillers", () => {
  it("never repeats a line until the others were used, nor twice in a row", () => {
    const f = new Fillers();
    const said = Array.from({ length: 60 }, () => f.next("think"));
    expect(new Set(said.slice(0, 8)).size).toBe(8);
    for (let i = 1; i < said.length; i++) expect(said[i]).not.toBe(said[i - 1]);
    for (const line of said) expect(ALL_FILLERS).toContain(line);
  });

  it("fits the moment", () => {
    expect(fillerKind("yes go on", null, 0)).toBe("short");
    expect(fillerKind("why does my cache evict the wrong node", null, 0)).toBe("think");
    expect(fillerKind("check my code please", "Read lld/x.ts", 0)).toBe("look");
    expect(fillerKind("check my code please", "node js-ts-isolation/cli.ts lld/x", 2)).toBe("run");
    expect(fillerKind("why does my cache evict the wrong node", null, 1)).toBe("still");
  });
});

describe("talking over Claude", () => {
  const MS = 64;
  /** Feeds loudness per slice; the leak of Claude's voice falls once it is ducked. */
  const run = (b: BargeIn, ms: number, voice: number, leak = 0, playing = true) => {
    const events: BargeEvent[] = [];
    for (let t = 0; t < ms; t += MS) {
      const ducked = events.filter(Boolean).at(-1) === "duck";
      const wobble = 0.6 + 0.4 * Math.sin(t / 90);
      events.push(b.push(0.002 + voice + leak * wobble * (ducked ? 0.12 : 1), MS, playing));
    }
    return events.filter(Boolean);
  };

  it("stops for real speech", () => {
    const b = new BargeIn();
    run(b, 2000, 0, 0.01);
    expect(run(b, 700, 0.1, 0.01)).toEqual(["duck", "interrupt"]);
  });

  it("carries on after a quick yeah", () => {
    const b = new BargeIn();
    run(b, 2000, 0, 0.01);
    expect([...run(b, 320, 0.1, 0.01), ...run(b, 600, 0, 0.001)]).toEqual(["duck", "resume"]);
  });

  it("is never interrupted by its own voice, even through loud speakers", () => {
    for (const leak of [0.01, 0.05, 0.12]) expect(run(new BargeIn(), 20_000, 0, leak)).not.toContain("interrupt");
  });

  it("hears the student while it is still thinking", () => {
    const b = new BargeIn();
    run(b, 2000, 0, 0, false);
    expect(run(b, 700, 0.06, 0, false)).toEqual(["duck", "interrupt"]);
  });

  it("knows the short words that mean stop", () => {
    const saying = "The keys have to wait for the lock.";
    for (const t of ["Wait.", "Stop!", "Hold on", "No, wait a second", "Okay, stop.", "Ok wait", "for the lock. Okay, wait", "Clara, wait"]) expect([t, cutIn(t, saying)]).toEqual([t, "wait"]);
    for (const t of ["", "Yeah.", "Okay.", "Right, right", "Mm-hmm", "have to wait"]) expect([t, cutIn(t, saying)]).toEqual([t, null]);
    expect(cutIn("Okay Lara, sleep", saying)).toBe("sleep");
  });

  it("reports soft words, but not its own voice all the time", () => {
    const b = new BargeIn();
    run(b, 2000, 0, 0.004);
    expect([...run(b, 400, 0.016, 0.004), ...run(b, 400, 0, 0.004)]).toEqual(["murmur"]);
  });
});

describe("Hey Lara", () => {
  it("hears its name the ways Whisper writes it, and keeps the question", () => {
    for (const t of ["Hey, Lara", "Hey Lara.", "Hi, Laura.", "Hello, Lara!", "Hey Clara.", "Hey, Lahra", "Hey Lera", "A Lara.", "Lara?", "Hey, Lala.", "Hey La ra", "Hey Lara, hey Lara", "I told her, hey Lara"]) expect(matchWake(t)).toEqual({ question: "" });
    expect(matchWake("Hey Lara, what should I do next?")).toEqual({ question: "what should I do next?" });
  });

  it("ignores other talk", () => {
    for (const t of ["", "Hilarious.", "Hey later, okay.", "Lara is here", "Hey, Larabee is here", "Hey, let me see", "Hello.", "Okay, later."]) expect(matchWake(t)).toBeNull();
  });

  it.each([
    ["sleep", ["LaraSleep", "Lara, sleep!", "Sleep Lara", "Okay Lara, go to sleep.", "Okay, sleep.", "Clara, sleep", "and that's the head pointer. Lara, sleep."]],
    ["wait", ["Ok wait", "Clara wait", "Wait, wait.", "Lara Wait", "Wait, Lara.", "Wait.", "Hold on.", "No, wait a second", "the left pointer moves wait wait"]],
    ["continue", ["Continue LAHRA.", "Continue, continue.", "Lara Continue", "Okay, continue.", "Go on."]],
  ])("knows the command: %s", (command, said) => {
    for (const t of said) expect([t, voiceCommand(t)]).toEqual([t, command]);
  });

  it("takes a question that only starts like a command as a question", () => {
    for (const t of ["", "Lara", "Wait, why is it O of n?", "Continue with the next problem", "How does thread sleep work?", "Stop at index i"])
      expect([t, voiceCommand(t)]).toEqual([t, null]);
  });

  it("greets by the time of day", () => {
    const at = (h: number) => greetingFor(new Date(2026, 11, 30, h));
    expect([4, 11].map(at)).toEqual(Array(2).fill("Good morning, Vijay."));
    expect([12, 16].map(at)).toEqual(Array(2).fill("Good afternoon, Vijay."));
    expect([17, 23, 2].map(at)).toEqual(Array(3).fill("Good evening, Vijay."));
  });
});

describe("navigate", () => {
  const problems = async () => [
    { id: "a", lcNumber: 875, title: "Koko Eating Bananas" },
    { id: "b", lcNumber: 1, title: "Two Sum" },
    { id: "c", lcNumber: 167, title: "Two Sum II" },
  ];
  const go = (q: string, from = "/") => findDestination(q, from, problems);

  it.each([
    ["Navigate to LC875.", "/dsa/875"],
    ["Lara, navigate to LeetCode 875", "/dsa/875"],
    ["Hey Lara, go to lead code problem 875 please.", "/dsa/875"],
    ["open LC 875 code editor", "/dsa/875/code_editor"],
    ["Navigate to Koko eating bananas", "/dsa/875"],
    ["open two sum", "/dsa/1"],
    ["Navigate to HLD boards", "/hld/boards"],
    ["Take me to the RLD page", "/lld"],
    ["open LLD 3", "/lld/3"],
    ["navigate to frontend system design concepts", "/fsd/concepts"],
    ["Go to HLD story 4", "/hld/check/4"],
    ["go to today", "/"],
    ["open the DSA mistakes page", "/dsa/learnings"],
    ["Navigate to practice recall.", "/review/practice"],
  ])("%s", async (q, href) => expect((await go(q))?.href).toBe(href));

  it("means the section you are in when only the page is named", async () => {
    expect((await go("open concepts", "/lld/3"))?.href).toBe("/lld/concepts");
  });

  it("says so when there is no such page, and leaves other requests to Claude", async () => {
    expect(await go("navigate to LC 241")).toEqual({ say: "LeetCode 241 isn't in your app, so there's no page to open." });
    expect((await go("navigate to the moon"))?.href).toBeUndefined();
    for (const q of ["go to the next part", "open my LeetCode tab", "How do I navigate a tree?", "go on", "what should I open first?"]) expect([q, await go(q)]).toEqual([q, null]);
  });
});
