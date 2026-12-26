/** A deleted key inside a transaction must hide the value underneath it, so deletion is stored too. */
export type Entry<V> = { deleted: false; value: V; expiresAtMs: number } | { deleted: true };

/** One level of changes. */
export type Layer<V> = Map<string, Entry<V>>;
