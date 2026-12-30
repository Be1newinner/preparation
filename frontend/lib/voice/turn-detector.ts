/**
 * Decides, from loudness alone, when the student starts and stops talking. "Quiet" is relative to
 * the room: the quietest moment of the last few seconds, so a fan or a quiet mic doesn't fool it.
 */
const FLOOR_WINDOW_MS = 3000;
const START_MS = 130; // shorter bumps (a key, a click) don't start a turn
const END_SILENCE_MS = 3200; // when nothing better is known; see endAfterMs
const MIN_SPEECH_MS = 300;

export type TurnEvent = "start" | "end" | "discard" | null;

export class TurnDetector {
  speaking = false;
  /** The silence that ends this turn. Set from what was said so far; back to the default on new speech. */
  endAfterMs = END_SILENCE_MS;
  quietMs = 0;
  private recent: number[] = [];

  constructor(private minSpeechMs = MIN_SPEECH_MS) {}

  private loudMs = 0; // while waiting: loud in a row; while speaking: loud in total

  reset() {
    this.speaking = false;
    this.loudMs = 0;
    this.quietMs = 0;
    this.endAfterMs = END_SILENCE_MS;
  }

  /** The student is already talking (they interrupted Claude). */
  begin() {
    this.reset();
    this.speaking = true;
    this.loudMs = MIN_SPEECH_MS;
  }

  /** One slice of audio: its RMS loudness (0–1) and its length. */
  push(rms: number, ms: number): TurnEvent {
    this.recent.push(rms);
    if (this.recent.length > FLOOR_WINDOW_MS / ms) this.recent.shift();
    const floor = Math.min(...this.recent);
    const loud = rms > (this.speaking ? Math.max(0.008, floor * 2) : Math.max(0.012, floor * 3));

    if (!this.speaking) {
      this.loudMs = loud ? this.loudMs + ms : 0;
      if (this.loudMs < START_MS) return null;
      this.speaking = true;
      this.quietMs = 0;
      return "start";
    }
    if (loud) {
      this.loudMs += ms;
      this.quietMs = 0;
      this.endAfterMs = END_SILENCE_MS;
      return null;
    }
    this.quietMs += ms;
    if (this.quietMs < this.endAfterMs) return null;
    const enough = this.loudMs >= this.minSpeechMs;
    this.reset();
    return enough ? "end" : "discard";
  }
}
