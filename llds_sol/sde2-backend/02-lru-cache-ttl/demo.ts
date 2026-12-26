import { check, checkThrows } from "../../shared/check.ts";
import { FakeClock } from "../../shared/clock.ts";
import { LruCache } from "./src/lru-cache.ts";

const clock = new FakeClock();
const cache = new LruCache<string, number>({ capacity: 2, clock });

cache.put("a", 1);
cache.put("b", 2);
cache.get("a"); // b is now the least recently used
cache.put("c", 3);
check("evicts the least recently used, not the oldest", [cache.get("a"), cache.get("b"), cache.get("c")], [1, undefined, 3]);

cache.put("a", 10);
check("updating a key doesn't grow the cache", [cache.get("a"), cache.size], [10, 2]);

cache.put("t", 5, 1000);
clock.advance(999);
check("alive just before its TTL", cache.get("t"), 5);
clock.advance(1);
check("gone exactly at its TTL", cache.get("t"), undefined);
check("an expired read frees the slot", cache.size, 1);

const single = new LruCache<string, number | undefined>({ capacity: 1, clock });
single.put("x", 1);
single.put("y", 2);
check("capacity 1 works", [single.get("x"), single.get("y")], [undefined, 2]);
check("deleting a missing key is safe", single.delete("nope"), false);
checkThrows("capacity 0 is rejected", () => new LruCache({ capacity: 0 }), /capacity/);
