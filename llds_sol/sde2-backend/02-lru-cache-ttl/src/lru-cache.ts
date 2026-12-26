import { systemClock, type Clock } from "../../../shared/clock.ts";
import { DoublyLinkedList, ListNode } from "./doubly-linked-list.ts";

export interface LruCacheOptions {
  capacity: number;
  /** Used when put() gets no ttlMs. Default: never expires. */
  defaultTtlMs?: number;
  clock?: Clock;
}

/** Invariant: the map and the list always hold exactly the same nodes. */
export class LruCache<K, V> {
  private readonly nodes = new Map<K, ListNode<K, V>>();
  private readonly recency = new DoublyLinkedList<K, V>();
  private readonly capacity: number;
  private readonly defaultTtlMs: number;
  private readonly clock: Clock;

  constructor({ capacity, defaultTtlMs = Infinity, clock = systemClock }: LruCacheOptions) {
    if (!Number.isInteger(capacity) || capacity <= 0) throw new RangeError("capacity must be a positive integer");
    this.capacity = capacity;
    this.defaultTtlMs = defaultTtlMs;
    this.clock = clock;
  }

  /** Counts expired entries that nobody has read since they expired. */
  get size(): number {
    return this.nodes.size;
  }

  get(key: K): V | undefined {
    const node = this.nodes.get(key);
    if (!node) return undefined;
    if (node.expiresAtMs <= this.clock.nowMs()) {
      this.delete(key);
      return undefined;
    }
    this.recency.moveToHead(node);
    return node.value;
  }

  put(key: K, value: V, ttlMs = this.defaultTtlMs): void {
    if (!(ttlMs > 0)) throw new RangeError("ttlMs must be positive");
    const expiresAtMs = this.clock.nowMs() + ttlMs;
    const existing = this.nodes.get(key);
    if (existing) {
      existing.value = value;
      existing.expiresAtMs = expiresAtMs;
      this.recency.moveToHead(existing);
      return;
    }
    if (this.nodes.size >= this.capacity) this.evictLeastRecent();
    const node = new ListNode(key, value, expiresAtMs);
    this.nodes.set(key, node);
    this.recency.addToHead(node);
  }

  delete(key: K): boolean {
    const node = this.nodes.get(key);
    if (!node) return false;
    this.recency.remove(node);
    return this.nodes.delete(key);
  }

  private evictLeastRecent(): void {
    const leastRecent = this.recency.tail;
    if (leastRecent) this.delete(leastRecent.key);
  }
}
