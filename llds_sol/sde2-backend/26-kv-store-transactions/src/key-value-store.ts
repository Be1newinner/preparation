import { systemClock, type Clock } from "../../../shared/clock.ts";
import type { Entry, Layer } from "./entry.ts";

/**
 * layers[0] is the committed data; each open transaction adds one layer on top.
 * Invariant: the newest layer that mentions a key decides its value.
 */
export class KeyValueStore<V> {
  private readonly layers: Layer<V>[] = [new Map()];
  private readonly clock: Clock;

  constructor(clock: Clock = systemClock) {
    this.clock = clock;
  }

  get(key: string): V | undefined {
    const entry = this.latestEntry(key);
    return entry && this.isLive(entry) ? entry.value : undefined;
  }

  set(key: string, value: V, ttlMs = Infinity): void {
    if (!(ttlMs > 0)) throw new RangeError("ttlMs must be positive");
    this.write(key, { deleted: false, value, expiresAtMs: this.clock.nowMs() + ttlMs });
  }

  /** True when the key existed. */
  delete(key: string): boolean {
    const entry = this.latestEntry(key);
    if (!entry || !this.isLive(entry)) return false;
    this.write(key, { deleted: true });
    return true;
  }

  /** Every live key, as seen by the current transaction. */
  keys(): string[] {
    const all = new Set(this.layers.flatMap((layer) => [...layer.keys()]));
    return [...all].filter((key) => {
      const entry = this.latestEntry(key);
      return entry !== undefined && this.isLive(entry);
    });
  }

  begin(): void {
    this.layers.push(new Map());
  }

  /** Moves the changes one level down: into the parent transaction, or into the committed data. */
  commit(): void {
    for (const [key, entry] of this.popTransaction()) this.write(key, entry);
  }

  rollback(): void {
    this.popTransaction();
  }

  private write(key: string, entry: Entry<V>): void {
    const isCommittedLayer = this.layers.length === 1;
    // Nothing lies under the committed layer, so a tombstone there would only waste memory
    if (entry.deleted && isCommittedLayer) this.layers[0].delete(key);
    else this.layers[this.layers.length - 1].set(key, entry);
  }

  private latestEntry(key: string): Entry<V> | undefined {
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const entry = this.layers[i].get(key);
      if (entry) return entry;
    }
    return undefined;
  }

  private isLive(entry: Entry<V>): entry is Extract<Entry<V>, { deleted: false }> {
    return !entry.deleted && entry.expiresAtMs > this.clock.nowMs();
  }

  private popTransaction(): Layer<V> {
    if (this.layers.length === 1) throw new Error("No open transaction");
    return this.layers.pop()!;
  }
}
