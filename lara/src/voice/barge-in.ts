/**
 * Notices the student talking over Claude. The browser removes most of Claude's own voice from the
 * microphone; what leaks through is handled in two steps: on a suspicion Claude's voice is turned
 * down ("duck"), which turns any leak down with it, and only speech that goes on is an interruption.
 * A quick "yeah" or "hmm" ends before that, and Claude carries on ("resume"). Words too soft for a
 * suspicion are reported once they end ("murmur"), so a quiet "wait" can still be recognised.
 */
const SUSPECT_MS = 190;
const SETTLE_MS = 130; // after ducking: the speakers and the echo need a moment to fall
const CONFIRM_MS = 250;
const GIVE_UP_MS = 380; // quiet for this long: it was nothing, or a short "yeah"
const FLOOR_WINDOW_MS = 3000;

export type BargeEvent = "duck" | "interrupt" | "resume" | "murmur" | null;

export class BargeIn {
  private recent: number[] = [];
  private leak = 0; // slow average of what the microphone hears while Claude speaks
  private loudMs = 0;
  private quietMs = 0;
  private duckedMs = 0;
  private ducked = false;
  private softMs = 0;
  private hushMs = 0;

  reset() {
    this.softMs = this.hushMs = 0;
    this.loudMs = this.quietMs = this.duckedMs = 0;
    this.ducked = false;
  }

  /** `low`: Claude's voice is turned down right now, so the leak heard is not the usual one. */
  push(rms: number, ms: number, playing: boolean, low = false): BargeEvent {
    this.recent.push(rms);
    if (this.recent.length > FLOOR_WINDOW_MS / ms) this.recent.shift();
    const quiet = Math.max(0.018, Math.min(...this.recent) * 3);
    const loud = rms > (playing && !this.ducked ? Math.max(quiet, 0.025, this.leak * 2.2) : quiet);
    const soft = rms > Math.max(0.012, Math.min(...this.recent) * 2.5, playing ? this.leak * 1.5 : 0);
    if (playing && !this.ducked && !low) this.leak += (rms - this.leak) * Math.min(1, ms / 1500);

    if (this.ducked) {
      this.duckedMs += ms;
      if (this.duckedMs <= SETTLE_MS) return null;
    }
    this.quietMs = loud ? 0 : this.quietMs + ms;
    if (loud) this.loudMs += ms;

    if (!this.ducked) {
      if (this.quietMs > 130) this.loudMs = 0;
      if (this.loudMs < SUSPECT_MS) {
        this.hushMs = soft ? 0 : this.hushMs + ms;
        if (soft) this.softMs += ms;
        if (this.hushMs < 250) return null;
        const murmur = this.softMs >= SUSPECT_MS;
        this.softMs = 0;
        return murmur ? "murmur" : null;
      }
      this.reset();
      this.ducked = true;
      return "duck";
    }
    if (this.loudMs >= CONFIRM_MS) {
      this.reset();
      return "interrupt";
    }
    if (this.quietMs < GIVE_UP_MS) return null;
    this.reset();
    return "resume";
  }
}
