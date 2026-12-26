import { check, checkThrows } from "../../shared/check.ts";
import { FakeClock } from "../../shared/clock.ts";
import { KeyValueStore } from "./src/key-value-store.ts";

const clock = new FakeClock();
const store = new KeyValueStore<number>(clock);

store.set("a", 1);
check("get, and a missing key", [store.get("a"), store.get("nope")], [1, undefined]);
check("delete says if the key existed", [store.delete("a"), store.delete("a")], [true, false]);

store.set("a", 1);
store.begin();
store.set("a", 2);
store.delete("a");
check("a delete inside a transaction hides the old value", store.get("a"), undefined);
store.rollback();
check("rollback restores it", store.get("a"), 1);

store.begin();
store.set("a", 10);
store.begin();
store.set("a", 20);
store.set("b", 5);
check("the inner transaction sees everything", [store.get("a"), store.keys()], [20, ["a", "b"]]);
store.rollback();
check("inner rollback keeps the outer change", [store.get("a"), store.get("b")], [10, undefined]);
store.begin();
store.delete("a");
store.commit();
check("inner commit goes to the outer one", store.get("a"), undefined);
store.rollback();
check("so the outer rollback undoes both", store.get("a"), 1);

store.begin();
store.delete("a");
store.commit();
check("a committed delete is final", [store.get("a"), store.keys()], [undefined, []]);

store.set("t", 7, 1000);
clock.advance(1000);
check("a value expires at its TTL", [store.get("t"), store.keys()], [undefined, []]);
checkThrows("commit needs a transaction", () => store.commit(), /No open transaction/);
