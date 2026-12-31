import { ALL_FILLERS, fillerKind, Fillers } from "@/lib/voice/fillers";
import { BargeIn } from "@/lib/voice/barge-in";
import { cutIn, voiceCommand } from "@/lib/voice/lara";
import { LiveTranscript, patienceMs } from "@/lib/voice/live-transcript";
import { SpeechSplitter, type SpeechPart } from "@/lib/voice/speech-splitter";
import { TurnDetector } from "@/lib/voice/turn-detector";

/**
 * The voice conversation, without any UI: microphone → transcript → Claude → speech, and round
 * again. Speech is transcribed while the student talks; their turn ends after a pause that depends
 * on whether the sentence sounds finished (or on tap()). The reply is read aloud sentence by sentence
 * while it is still being written, blocks that must be seen go to `onShow`, and a short "let me
 * think" fills the gap when the answer needs longer than a moment. The student can cut in any time: the
 * reply is then held, and what they say decides. "Continue" (or nothing) picks it up again, "wait"
 * keeps it held, "Lara, sleep" ends the voice chat, and anything else is a new question.
 */
export type VoiceState = "starting" | "listening" | "transcribing" | "thinking" | "speaking" | "paused" | "failed";
export type VisualPart = { title: string; markdown: string };
export type AskResult = { text: string; error?: string };
export interface AskEvents {
  delta: (d: string) => void;
  tool: (summary: string) => void;
}
/** `cutOffAt`: the student interrupted the last reply during this sentence. */
export type Ask = (text: string, on: AskEvents, cutOffAt?: string) => Promise<AskResult>;

export type Opening = { greeting: string; question: string };

interface Callbacks {
  ask: Ask;
  /** Stops the reply being written */
  cancelAsk: () => void;
  onState: (s: VoiceState) => void;
  /** What Claude is saying, or a status line */
  onCaption: (text: string) => void;
  /** Subtitle of what the student is saying, updated while they talk ("" = a new turn starts) */
  onHeard: (text: string) => void;
  onShow: (v: VisualPart) => void;
  /** "Lara, sleep" */
  onSleep: () => void;
  /** A new reply starts: the next onShow begins a new set */
  onReply: () => void;
}

export const RATE = 16_000;
const PRE_ROLL = 8; // slices kept from before speech is noticed (~0.5 s), so the first word isn't cut
const MAX_SLICES = (5 * 60 * RATE) / 1024; // 5 minutes: finish the turn anyway

const FIRST_FILLER_MS = 250; // silence after the student's turn before "let me think"
const NEXT_FILLER_MS = 5000;
const MAX_FILLERS = 4;
/** Their audio, kept between voice chats */
const fillerAudio = new Map<string, AudioBuffer>();

const WAITING = "Paused. Ask me something, or say “continue”.";

/** A reply the student cut into. It goes on being written, but nothing of it is said or shown. */
interface Held {
  turn: AbortController;
  /** The sentence that was cut off */
  saying: string;
  /** They asked for the pause, so only "continue" ends it; otherwise silence does too */
  waiting: boolean;
  released: Promise<void>;
  release: () => void;
}

type Playable = { part: SpeechPart; audio?: Promise<AudioBuffer> };

export class VoiceEngine {
  state: VoiceState = "starting";
  private closed = false;
  private stream?: MediaStream;
  private micCtx?: AudioContext;
  private outCtx?: AudioContext;
  private analyser?: AnalyserNode;
  private volume?: GainNode;
  private wave = new Float32Array(512);
  private micLevel = 0;
  private detector = new TurnDetector();
  private transcript = this.newTranscript();
  private turnSlices = 0;
  private bargeIn = new BargeIn();
  /** The last ~2 s of microphone while Claude has the turn, so an interruption keeps its first words */
  private overheard: Float32Array[] = [];
  /** The sentence being said, and the one that was cut off by an interruption */
  private saying = "";
  private cutOffAt: string | undefined;
  private fillers = new Fillers();
  private deafUntil = 0;
  /** Everything belonging to one question + answer; aborted when it is interrupted */
  private turn: AbortController | null = null;

  /** `opening`: called by name, so say hello first, then answer what was asked along with the name. */
  private held: Held | null = null;
  /** Settles when the question being answered is off Claude's hands */
  private asking: Promise<unknown> = Promise.resolve();
  private stopAudio = () => {};
  private low = false;
  private nextProbe = 0;
  private probeGap = 1000;

  constructor(private cb: Callbacks, private opening?: Opening) {}

  async start() {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("This window can't use a microphone.");
      this.cb.onCaption("Allow the microphone…");
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (this.closed) return this.release();
      this.outCtx = new AudioContext();
      this.analyser = this.outCtx.createAnalyser();
      this.analyser.fftSize = 512;
      this.volume = this.outCtx.createGain();
      this.volume.connect(this.analyser).connect(this.outCtx.destination);
      this.micCtx = new AudioContext({ sampleRate: RATE });
      const micCtx = this.micCtx;
      const [track] = this.stream.getAudioTracks();
      track.onended = () => this.fail("The microphone was disconnected.");
      await Promise.all([micCtx.audioWorklet.addModule("/voice-capture-worklet.js"), this.warm()]);
      if (this.closed) return;
      const capture = new AudioWorkletNode(micCtx, "voice-capture");
      capture.port.onmessage = (e: MessageEvent<Float32Array>) => this.onSlice(e.data);
      // The worklet writes no output, so this is silent; being connected keeps it running
      micCtx.createMediaStreamSource(this.stream).connect(capture).connect(micCtx.destination);
      this.cb.onCaption("Say something. I answer when you pause, or tap the circle.");
      if (this.opening) await this.greet(this.opening);
      else this.listen();
      void this.prepareFillers();
    } catch (e) {
      const name = e instanceof DOMException ? e.name : "";
      if (name === "NotAllowedError") this.fail("The microphone is blocked. Allow it for this app, then try again.");
      else if (name === "NotFoundError") this.fail("No microphone found. Connect one, then try again.");
      else this.fail(e instanceof Error ? e.message : "Voice chat couldn't start.");
    }
  }

  private async greet({ greeting, question }: Opening) {
    const { signal } = (this.turn = new AbortController());
    // Without a voice the chat still works: the reply will report the problem
    const audio = await this.synthesize(greeting, signal).catch(() => null);
    if (audio) await this.sayAll(greeting, audio, signal);
    if (this.closed || signal.aborted) return; // aborted = the student talked over it and has the turn
    if (question) void this.finish(question);
    else this.listen();
  }

  /** Ends the voice chat. A reply still being written is left to finish: it's saved in Ask Lara. */
  close() {
    this.closed = true;
    this.endTurns();
    this.release();
  }

  /** The orb: finish my turn, or interrupt Claude's. */
  tap() {
    if (this.state === "listening") {
      if (this.detector.speaking) void this.finish();
    } else if (this.state === "paused") this.listen();
    else if (this.state === "speaking") this.interrupt([], true);
    else if (this.state === "thinking" || this.state === "transcribing") {
      this.turn?.abort();
      if (this.state === "thinking") this.cb.cancelAsk();
      this.listen();
    }
  }

  togglePause() {
    if (this.state === "paused") return this.listen();
    if (this.state !== "listening") return;
    this.set("paused");
    this.micLevel = 0;
    this.cb.onCaption("");
  }

  /** How loud it is right now, 0–1: the student while listening, Claude while speaking. */
  level(): number {
    if (this.state === "listening") return this.micLevel;
    if (this.state !== "speaking" || !this.analyser) return 0;
    this.analyser.getFloatTimeDomainData(this.wave);
    return loudness(rmsOf(this.wave));
  }

  private set(s: VoiceState) {
    if (this.closed) return;
    this.state = s;
    this.cb.onState(s);
  }

  private fail(message: string) {
    if (this.closed) return;
    this.endTurns();
    this.release();
    this.set("failed");
    this.cb.onCaption(message);
  }

  private endTurns() {
    this.turn?.abort();
    this.held?.turn.abort();
    this.held?.release();
    this.held = null;
  }

  private release() {
    this.stream?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    void this.micCtx?.close().catch(() => {});
    void this.outCtx?.close().catch(() => {});
    this.stream = this.micCtx = this.outCtx = undefined;
  }

  /** Waits for the speech models; the first time ever they are downloaded, so show how far it is. */
  private async warm() {
    this.cb.onCaption("Waking up…");
    const poll = setInterval(async () => {
      const s = await getJson<{ progress: { loaded: number; total: number } | null }>("/api/v1/voice/status").catch(() => null);
      if (this.state !== "starting" || !s?.progress || s.progress.total < 20e6) return; // small = files already here
      const { loaded, total } = s.progress;
      this.cb.onCaption(`Downloading the voice (first time only): ${Math.round(loaded / 1e6)} of ${Math.round(total / 1e6)} MB`);
    }, 1000);
    try {
      await getJson("/api/v1/voice/warm", { method: "POST" });
    } finally {
      clearInterval(poll);
    }
  }

  private newTranscript(): LiveTranscript {
    const transcript: LiveTranscript = new LiveTranscript(
      transcribe,
      (text, complete) => {
        if (this.closed || transcript !== this.transcript) return; // an interrupted turn
        if (text) this.cb.onHeard(text);
        // Clearly not a command: stop the old answer now, so Claude is free when the question is complete
        if (text.split(/\s+/).length >= 3 && !voiceCommand(text)) this.dropHeld();
        if (!complete) return;
        this.detector.endAfterMs = patienceMs(text);
        // A command needs no thinking pause: do it now
        const command = voiceCommand(text);
        if (this.state === "listening" && command && (command !== "continue" || this.held)) void this.finish(text);
      }
    );
    return transcript;
  }

  /** Claude goes quiet and the student has the turn; `said` = what they already said over Claude. */
  private interrupt(said: Float32Array[] = [], waiting = false) {
    if (this.turn) {
      let release = () => {};
      const released = new Promise<void>((resolve) => (release = resolve));
      this.held = { turn: this.turn, saying: this.saying, waiting, released, release };
    }
    this.stopAudio();
    this.listen();
    if (!said.length) return;
    this.deafUntil = 0;
    this.cb.onHeard("");
    this.detector.begin();
    for (const slice of said) this.transcript.push(slice, 0);
  }

  /** "Continue": the held reply goes on, from the start of the sentence that was cut off. */
  private resumeHeld() {
    const held = this.held;
    if (!held) return this.listen();
    this.held = null;
    this.turn = held.turn;
    this.saying = held.saying;
    this.overheard = [];
    this.bargeIn.reset();
    this.low = false;
    this.setVolume(1);
    this.cb.onHeard("");
    this.set("thinking");
    held.release();
  }

  /** The student moved on: the held reply is over. */
  private dropHeld() {
    const held = this.held;
    if (!held) return;
    this.held = null;
    if (held.saying) this.cutOffAt = held.saying;
    held.turn.abort();
    held.release();
    this.cb.cancelAsk();
  }

  private isHeld(signal: AbortSignal) {
    return this.held?.turn.signal === signal;
  }

  /** Waits while this reply is held. */
  private async unheld(signal: AbortSignal) {
    while (this.held && this.isHeld(signal)) await this.held.released;
  }

  /** A noise, not words: she carries on, unless she was asked to wait. */
  private nothingSaid() {
    if (this.held && !this.held.waiting) this.resumeHeld();
    else this.listen();
  }

  /** Claude is thinking or speaking: is the student talking over it? */
  private overhear(slice: Float32Array, rms: number, ms: number) {
    this.overheard.push(slice);
    if (this.overheard.length > 30) this.overheard.shift();
    const event = this.bargeIn.push(rms, ms, this.state === "speaking", this.low);
    if (event === "duck") {
      this.low = true;
      this.setVolume(0.12);
    } else if (event === "interrupt") this.interrupt(this.overheard);
    else if (event === "resume") {
      // Short: "wait", or only "yeah"? She stays quiet until that is known
      this.setVolume(0.3);
      void this.checkCutIn(18);
    } else if (event === "murmur" && performance.now() > this.nextProbe) {
      this.probeGap = Math.min(16_000, this.probeGap * 2); // her own voice, or the room: ask less and less often
      this.nextProbe = performance.now() + this.probeGap;
      void this.checkCutIn(24);
    }
  }

  /** Were the last words (`slices` of them) a "wait" or a "sleep"? */
  private async checkCutIn(slices: number) {
    const { turn } = this;
    const text = await transcribe(this.overheard.slice(-slices)).catch(() => "");
    if (!turn || turn !== this.turn || turn.signal.aborted) return;
    const meant = cutIn(text, this.saying);
    if (meant === "sleep") this.sleep();
    else if (meant === "wait") this.interrupt([], true);
    else if (this.low) {
      this.low = false;
      this.setVolume(1);
    }
  }

  private sleep() {
    this.dropHeld();
    this.turn?.abort();
    this.cb.cancelAsk();
    this.cb.onSleep();
  }

  private setVolume(v: number) {
    if (this.volume && this.outCtx) this.volume.gain.setTargetAtTime(v, this.outCtx.currentTime, 0.02);
  }

  private listen() {
    this.turn = null;
    this.saying = "";
    this.overheard = [];
    this.bargeIn.reset();
    this.low = false;
    this.nextProbe = 0;
    this.probeGap = 1000;
    this.setVolume(1);
    this.transcript = this.newTranscript();
    this.turnSlices = 0;
    this.detector.reset();
    this.deafUntil = performance.now() + 250; // the tail of Claude's own voice
    this.set("listening");
    if (this.held?.waiting) this.cb.onCaption(WAITING);
  }

  private onSlice(slice: Float32Array) {
    const rms = rmsOf(slice);
    const ms = (slice.length / RATE) * 1000;
    if (this.state === "thinking" || this.state === "speaking") return this.overhear(slice, rms, ms);
    if (this.state !== "listening" || performance.now() < this.deafUntil) return;
    this.micLevel = loudness(rms);
    const event = this.detector.push(rms, ms);
    if (event === "start") this.cb.onHeard("");
    if (event === "discard") this.nothingSaid();
    else if (event === "end" || this.turnSlices > MAX_SLICES) void this.finish();
    else if (this.detector.speaking) {
      this.turnSlices++;
      this.transcript.push(slice, this.detector.quietMs);
    } else this.transcript.preRoll(slice, PRE_ROLL);
  }

  /** The student's turn is over: answer it. `asked` = the words, when they are known already. */
  private async finish(asked?: string) {
    this.micLevel = 0;
    const turn = (this.turn = new AbortController());
    this.set("transcribing");
    try {
      const text = asked ?? (await this.transcript.finish());
      if (turn.signal.aborted) return;
      if (!text) return this.nothingSaid();
      const command = voiceCommand(text);
      if (command === "sleep") return this.sleep();
      if (command === "wait") {
        if (this.held) this.held.waiting = true;
        return this.listen();
      }
      if (command === "continue" && this.held) return this.resumeHeld();
      this.cb.onHeard(text);
      this.dropHeld();
      await this.asking; // one question at a time
      if (turn.signal.aborted) return;
      await this.reply(text, turn.signal);
    } catch (e) {
      await this.unheld(turn.signal);
      if (turn.signal.aborted) return;
      this.cb.onCaption(e instanceof Error ? e.message : "Something went wrong. Say it again.");
    }
    if (!turn.signal.aborted) this.listen();
  }

  private async reply(question: string, signal: AbortSignal) {
    this.set("thinking");
    this.cb.onCaption("");
    this.cb.onReply();
    const queue: Playable[] = [];
    let wake = () => {};
    let written = false;
    let arriving = false; // the answer itself is coming in: no filler now
    let tool: string | null = null; // what Claude is doing, until it speaks again
    signal.addEventListener("abort", () => wake(), { once: true });
    const splitter = new SpeechSplitter((part) => {
      if (signal.aborted) return;
      // Fetch the audio right away, so the next sentence is ready when this one ends
      const audio = part.type === "say" ? this.synthesize(part.text, signal) : undefined;
      audio?.catch(() => {});
      queue.push({ part, audio });
      wake();
    });

    const cutOffAt = this.cutOffAt;
    this.cutOffAt = undefined;
    let streamed = false;
    const answer = this.cb
      .ask(question, {
        delta: (d) => {
          streamed = true;
          tool = null;
          arriving = true;
          splitter.push(d);
        },
        tool: (summary) => {
          tool = summary;
          arriving = false;
          if (!signal.aborted && this.state === "thinking") this.cb.onCaption(summary);
        },
      }, cutOffAt)
      .then((r) => {
        if (!streamed && r.text) splitter.push(r.text);
        splitter.end();
        return r;
      })
      .finally(() => {
        written = true;
        wake();
      });
    this.asking = answer.catch(() => {}); // its error is reported below, after the queue

    /** The next thing to say or show, once it can start at once; null = the reply is over. */
    const nextReady = async (): Promise<{ part: SpeechPart; buffer?: AudioBuffer } | null> => {
      while (!queue.length && !written && !signal.aborted) await new Promise<void>((resolve) => (wake = resolve));
      const next = signal.aborted ? undefined : queue.shift();
      return next ? { part: next.part, buffer: await next.audio } : null;
    };

    let said = 0;
    let quietUntil = performance.now() + FIRST_FILLER_MS;
    while (!signal.aborted) {
      const ready = nextReady();
      let settled = false;
      const done = ready.then(
        () => void (settled = true),
        () => void (settled = true)
      );
      while (!settled && !signal.aborted) {
        if (this.isHeld(signal)) {
          await this.unheld(signal);
          quietUntil = performance.now() + FIRST_FILLER_MS;
          continue;
        }
        const wait = said >= MAX_FILLERS ? 60_000 : Math.max(50, quietUntil - performance.now());
        const timer = sleep(wait);
        await Promise.race([done, timer.promise]);
        timer.cancel();
        if (settled || signal.aborted || this.isHeld(signal) || said >= MAX_FILLERS || performance.now() < quietUntil) continue;
        if (arriving) {
          quietUntil = performance.now() + 1500; // its first sentence is being recorded
          continue;
        }
        const line = this.fillers.next(fillerKind(question, tool, said++));
        const audio = fillerAudio.get(line);
        if (audio) await this.say(line, audio, signal);
        if (!settled && !signal.aborted && !this.isHeld(signal)) {
          this.set("thinking");
          this.cb.onCaption(tool ?? "");
        }
        quietUntil = performance.now() + NEXT_FILLER_MS;
      }
      const next = await ready;
      await this.unheld(signal);
      if (!next || signal.aborted) break;
      if (next.part.type === "show") this.cb.onShow({ title: next.part.title, markdown: next.part.markdown });
      else if (next.buffer) {
        await this.sayAll(next.part.text, next.buffer, signal);
        said = Math.max(said, 1); // from here on a gap means more work, not a first thought
        quietUntil = performance.now() + NEXT_FILLER_MS / 2;
      }
    }
    if (signal.aborted) return;
    const { error } = await answer;
    await this.unheld(signal);
    if (signal.aborted) return;
    if (error) throw new Error(error);
  }

  /** One sentence of the reply. Cut off by the student: said again from its start once it goes on. */
  private async sayAll(text: string, audio: AudioBuffer, signal: AbortSignal) {
    do {
      await this.unheld(signal);
      if (!signal.aborted) this.saying = text;
    } while (!(await this.say(text, audio, signal)) && !signal.aborted);
  }

  /** False = it was cut off. */
  private async say(text: string, audio: AudioBuffer, signal: AbortSignal): Promise<boolean> {
    if (signal.aborted || this.isHeld(signal)) return false;
    this.cb.onCaption(text);
    this.set("speaking");
    return this.play(audio, signal);
  }

  /** Records the "let me think" lines in the background, one by one, so they can start at once. */
  private async prepareFillers() {
    for (const line of ALL_FILLERS) {
      if (this.closed) return;
      if (fillerAudio.has(line)) continue;
      const audio = await this.synthesize(line).catch(() => null);
      if (audio) fillerAudio.set(line, audio);
    }
  }

  private async synthesize(text: string, signal?: AbortSignal): Promise<AudioBuffer> {
    const res = await fetch("/api/v1/voice/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal,
    });
    if (!res.ok || !this.outCtx) throw new Error("Lara's answer is in Ask Lara, but the voice failed.");
    return this.outCtx.decodeAudioData(await res.arrayBuffer());
  }

  private play(buffer: AudioBuffer, signal: AbortSignal): Promise<boolean> {
    return new Promise((resolve) => {
      if (!this.outCtx || !this.volume) return resolve(true);
      const source = this.outCtx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.volume);
      let whole = true;
      const stop = () => {
        whole = false;
        source.stop();
      };
      this.stopAudio = stop;
      source.onended = () => {
        signal.removeEventListener("abort", stop);
        if (this.stopAudio === stop) this.stopAudio = () => {};
        resolve(whole);
      };
      signal.addEventListener("abort", stop, { once: true });
      source.start();
    });
  }
}

function sleep(ms: number) {
  let cancel = () => {};
  const promise = new Promise<void>((resolve) => {
    const id = setTimeout(resolve, ms);
    cancel = () => {
      clearTimeout(id);
      resolve();
    };
  });
  return { promise, cancel };
}

export async function transcribe(slices: Float32Array[]): Promise<string> {
  const { text } = await getJson<{ text: string }>("/api/v1/voice/transcribe", {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: toPcm16(slices),
  });
  return text;
}

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.message ?? `HTTP ${res.status}`);
  return body.data as T;
}

export function rmsOf(samples: Float32Array): number {
  let sum = 0;
  for (const v of samples) sum += v * v;
  return Math.sqrt(sum / samples.length);
}

/** RMS → 0–1 the way ears hear it: −50 dB is silence, −14 dB is loud speech. */
function loudness(rms: number): number {
  return Math.min(1, Math.max(0, (20 * Math.log10(rms + 1e-6) + 50) / 36));
}

function toPcm16(slices: Float32Array[]): ArrayBuffer {
  const out = new Int16Array(slices.reduce((n, s) => n + s.length, 0));
  let i = 0;
  for (const s of slices) for (const v of s) out[i++] = Math.max(-1, Math.min(1, v)) * 32767;
  return out.buffer;
}
