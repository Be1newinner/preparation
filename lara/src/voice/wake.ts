import { matchWake } from "@/lib/voice/lara";
import { RATE, rmsOf, transcribe } from "@/lib/voice/engine";
import { TurnDetector } from "@/lib/voice/turn-detector";

/**
 * Listens for "Hey Lara" while no voice chat is running. Silence is dropped right here; each short
 * stretch of speech is transcribed by the speech helper on this machine, checked, and forgotten.
 */
const PRE_ROLL = 8; // slices from before speech is noticed (~0.5 s), so "Hey" isn't cut off
const WARM_MS = 4 * 60_000; // the speech helper stops after 10 idle minutes
const PAUSE_MS = 550; // a call is short: check it soon after it ends
const MAX_SLICES = (15 * RATE) / 1024; // longer talk isn't a call: skip it

export type WakeState = "off" | "listening" | "blocked";

export class WakeListener {
  private closed = false;
  private stream?: MediaStream;
  private ctx?: AudioContext;
  private detector = new TurnDetector(180);
  private slices: Float32Array[] = [];
  private checking = false;
  private next: Float32Array[] | null = null; // said during a check
  private warm?: ReturnType<typeof setInterval>;

  /** `onWake`: Lara was called; `question` = what was said right after the name ("" = nothing). */
  constructor(private onWake: (question: string) => void, private onState: (s: WakeState) => void, private onHeard: (text: string) => void) {}

  async start() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      this.stream = stream;
      if (this.closed) return this.release();
      const ctx = (this.ctx = new AudioContext({ sampleRate: RATE }));
      stream.getAudioTracks()[0].onended = () => this.fail(); // unplugged, or permission taken back
      await ctx.audioWorklet.addModule("/voice-capture-worklet.js");
      if (this.closed) return;
      const capture = new AudioWorkletNode(ctx, "voice-capture");
      capture.port.onmessage = (e: MessageEvent<Float32Array>) => this.onSlice(e.data);
      ctx.createMediaStreamSource(stream).connect(capture).connect(ctx.destination);
      // Browsers may hold audio back until the first click or key press on the page
      const running = () => {
        if (!this.closed) this.onState(ctx.state === "running" ? "listening" : "off");
      };
      ctx.onstatechange = running;
      running();
      window.addEventListener("pointerdown", this.unlock);
      window.addEventListener("keydown", this.unlock);
      // Load the models now and keep them loaded, so every call is answered quickly
      const warm = () => void fetch("/api/v1/voice/warm", { method: "POST" }).catch(() => {});
      warm();
      this.warm = setInterval(warm, WARM_MS);
    } catch {
      this.fail();
    }
  }

  close() {
    this.closed = true;
    this.release();
  }

  private unlock = () => void this.ctx?.resume().catch(() => {});

  private fail() {
    if (this.closed) return;
    this.close();
    this.onState("blocked");
  }

  private release() {
    clearInterval(this.warm);
    window.removeEventListener("pointerdown", this.unlock);
    window.removeEventListener("keydown", this.unlock);
    this.stream?.getTracks().forEach((t) => {
      t.onended = null;
      t.stop();
    });
    if (this.ctx) this.ctx.onstatechange = null;
    void this.ctx?.close().catch(() => {});
    this.stream = this.ctx = undefined;
  }

  private onSlice(slice: Float32Array) {
    if (this.closed) return;
    this.detector.endAfterMs = PAUSE_MS;
    const event = this.detector.push(rmsOf(slice), (slice.length / RATE) * 1000);
    if (event === "end") {
      const said = this.slices;
      this.slices = [];
      if (said.length <= MAX_SLICES) void this.check(said);
      return;
    }
    if (event === "discard") this.slices = [];
    if (this.slices.length <= MAX_SLICES) this.slices.push(slice);
    if (!this.detector.speaking && this.slices.length > PRE_ROLL) this.slices.shift();
  }

  private async check(said: Float32Array[]) {
    if (this.checking) return void (this.next = said); // one at a time: a check uses several CPU cores
    this.checking = true;
    const text = await transcribe(said).catch(() => "");
    this.checking = false;
    if (this.closed) return;
    if (text) this.onHeard(text);
    const wake = matchWake(text);
    if (wake) return this.onWake(wake.question);
    const { next } = this;
    this.next = null;
    if (next) void this.check(next);
  }
}
