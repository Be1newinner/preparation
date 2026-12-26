import { check, checkThrows } from "../../shared/check.ts";
import { FakeClock } from "../../shared/clock.ts";
import type { Transaction } from "./src/entities/transaction.ts";
import { IdempotencyStore } from "./src/services/idempotency-store.ts";
import { EXTERNAL_ACCOUNT, Ledger } from "./src/services/ledger.ts";
import { WalletService } from "./src/services/wallet-service.ts";

const ledger = new Ledger();
ledger.openAccount("asha");
ledger.openAccount("ravi");
const wallet = new WalletService(ledger, new IdempotencyStore<Transaction>(), new FakeClock());
const balances = () => ["asha", "ravi"].map((id) => ledger.balanceOf(id));

wallet.topUp("k1", "asha", 10000);
const first = wallet.transfer("k2", "asha", "ravi", 4000);
check("a transfer moves money", balances(), [6000, 4000]);

const retried = wallet.transfer("k2", "asha", "ravi", 4000);
check("a retry returns the same transaction and moves nothing", [retried.id, balances()], [first.id, [6000, 4000]]);
checkThrows("a key can't be reused for another request", () => wallet.transfer("k2", "asha", "ravi", 1), /different request/);

checkThrows("no negative balance", () => wallet.transfer("k3", "asha", "ravi", 6001), /enough money/);
checkThrows("an unknown receiver fails", () => wallet.transfer("k4", "asha", "ghost", 100), /Unknown account/);
check("failed transfers change nothing", balances(), [6000, 4000]);
wallet.topUp("k5", "asha", 1);
check("a failed key can be retried once there is money", wallet.transfer("k3", "asha", "ravi", 6001).kind, "transfer");

wallet.reverse("k6", first.id);
check("a reversal gives the money back", balances(), [4000, 6001]);
checkThrows("a transaction is reversed once", () => wallet.reverse("k7", first.id), /already reversed/);

check("history, newest first", ledger.historyOf("ravi").map((t) => t.kind), ["reversal", "transfer", "transfer"]);
check("balances match the full history", ["asha", "ravi"].map((id) => ledger.auditBalanceOf(id)), balances());
check("no money is created or lost", ledger.balanceOf(EXTERNAL_ACCOUNT) + balances()[0] + balances()[1], 0);
checkThrows("fractions of a paisa are rejected", () => wallet.topUp("k8", "asha", 0.5), /whole paise/);
