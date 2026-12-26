# 26 · In-memory Key-Value Store with Transactions

## The question
Usually asked in steps: (1) `get`, `set`, `delete`; (2) expiry; (3) `begin`, `commit`, `rollback`; (4) nested transactions.

## Design
A **stack of layers**. The bottom layer is the committed data, and `begin` adds an empty one on top.
- Read: search from the top; the first layer that has the key wins.
- Write: always to the top layer.
- `rollback`: drop the top layer. `commit`: merge it into the one below.

Nesting comes for free.

## Invariant
The newest layer that mentions a key decides its value. So a delete must be **stored** (a tombstone); otherwise the read falls through to the old value.

## Complexity
| Operation | Cost |
|---|---|
| `get` / `set` / `delete` | O(depth) at most |
| `begin` / `rollback` | O(1) |
| `commit` | O(keys changed) |

## Trade-offs to say
- Copying the whole map on `begin` is simpler but costs O(all keys) every time.
- An undo log (store old values, replay backwards) gives O(1) reads but makes rollback do the work.
- Expired values keep their memory until overwritten or deleted. Add a sweep, or a heap by expiry.
- One user at a time. Several clients at once need isolation: a layer stack per client, with version checks at commit.

## Now add X
- **`count(value)`** in O(1): keep a value → count map per layer, as deltas.
- **Save to disk:** append each commit to a log and replay it on start.

## Say it out loud
"A transaction is just a layer of changes. Reads go top down, rollback drops the layer, commit merges it down, and deletes are stored as tombstones so they hide what's below."
