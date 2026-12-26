/** Remembers the result of each key, so a retried request returns the first result. */
export class IdempotencyStore<T> {
  private readonly saved = new Map<string, { fingerprint: string; result: T }>();

  run(key: string, fingerprint: string, action: () => T): T {
    const previous = this.saved.get(key);
    if (previous) {
      if (previous.fingerprint !== fingerprint) throw new Error(`Key ${key} was used for a different request`);
      return previous.result;
    }
    const result = action(); // a failure isn't saved, so the caller may retry with the same key
    this.saved.set(key, { fingerprint, result });
    return result;
  }
}
