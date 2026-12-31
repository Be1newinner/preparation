/**
 * Turns the student's speech into text while they are still talking: a live subtitle, and a final
 * text that is usually ready the moment the turn ends. One request at a time (each uses several CPU
 * cores). Long answers are cut at pauses into segments, so the last step never gets slower.
 */
const EARLY_PAUSE_MS = 300; // a pause this long: transcribe now, it may be the end of the turn
const REFRESH_SLICES = 40; // while talking without a pause: refresh the subtitle every ~2.5 s
const SEGMENT_SLICES = 190; // ~12 s: at the next pause, close the segment

export type Transcribe = (slices: Float32Array[]) => Promise<string>;

export class LiveTranscript {
  private closed: string[] = []; // finished segments
  private slices: Float32Array[] = []; // the current segment
  private voiced = 0; // how much of the segment there was at the last loud moment
  private text = ""; // of the current segment…
  private covers = 0; // …up to here
  private job: Promise<void> | null = null;

  /** `onText`: the whole turn so far; `complete` = it includes everything said up to now. */
  constructor(private transcribe: Transcribe, private onText: (text: string, complete: boolean) => void) {}

  get length() {
    return this.slices.length;
  }

  /** Before speech starts: keep only the last few slices. */
  preRoll(slice: Float32Array, keep: number) {
    this.slices.push(slice);
    if (this.slices.length > keep) this.slices.shift();
    this.voiced = this.slices.length;
  }

  push(slice: Float32Array, quietMs: number) {
    this.slices.push(slice);
    if (quietMs === 0) this.voiced = this.slices.length;
    if (this.job) return;
    const paused = quietMs >= EARLY_PAUSE_MS;
    if (paused && this.covers >= this.voiced && this.slices.length > SEGMENT_SLICES) this.closeSegment();
    else if (this.covers < this.voiced && (paused || this.slices.length - this.covers >= REFRESH_SLICES)) void this.run();
  }

  /** The turn is over: the full text, waiting only for what hasn't been transcribed yet. */
  async finish(): Promise<string> {
    await this.job;
    if (this.covers < this.voiced) await this.run();
    return this.all();
  }

  private all() {
    return [...this.closed, this.text].filter(Boolean).join(" ");
  }

  private closeSegment() {
    if (this.text) this.closed.push(this.text);
    this.slices = [];
    this.voiced = this.covers = 0;
    this.text = "";
  }

  private run(): Promise<void> {
    const upTo = this.slices.length;
    this.job = this.transcribe(this.slices.slice())
      .then((text) => {
        this.text = text;
        this.covers = upTo;
        this.job = null;
        this.onText(this.all(), this.covers >= this.voiced);
      })
      .catch((e) => {
        this.job = null;
        throw e;
      });
    const job = this.job;
    job.catch(() => {}); // a failed subtitle is retried; finish() reports the error
    return job;
  }
}

const UNFINISHED = /(?:\b(?:and|or|but|so|because|then|if|when|like|the|a|an|to|of|for|with|is|are|that|which|my|i|um+|uh+|hmm+|er+)[.,]?|,|…|\.\.\.|-)$/i;

/** How long a silence ends the turn after these words: short after a finished sentence, long after "because…". */
export function patienceMs(text: string): number {
  if (!text) return 0;
  if (UNFINISHED.test(text.trim())) return 3000;
  return /[.?!]$/.test(text.trim()) ? 1100 : 1800;
}
