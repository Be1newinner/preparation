# 02 · LRU Cache with TTL

## The question
A fixed-size cache with O(1) `get` and `put`. When full, remove the least recently used entry. Entries can expire.

## Design
- `Map` finds a node in O(1); the **doubly linked list** keeps recency order and removes a middle node in O(1).
- `DoublyLinkedList` knows only pointers. `LruCache` knows capacity and expiry.
- TTL is checked **on read** (lazy), so no timers are needed.

## Invariant
The map and the list hold exactly the same nodes. Every insert and delete touches both.

## Complexity
`get`, `put`, `delete`: O(1). Space: O(capacity).

## Trade-offs to say
- In JavaScript, `Map` keeps insertion order, so delete + set gives a shorter LRU. Say so, but build the list: that's what they're testing.
- Lazy expiry can evict a live entry while an expired one still holds a slot. Fix if it matters: a min-heap on `expiresAtMs`, making `put` O(log n).

## Now add X
- **LFU or FIFO:** extract an `EvictionPolicy` (`onRead`, `onWrite`, `pickVictim`); the list becomes the LRU policy.
- **Hit rate:** count hits and misses inside `get`.

## Say it out loud
"I need O(1) lookup and O(1) reordering. A map gives the first and a doubly linked list gives the second, so I keep both in sync."
