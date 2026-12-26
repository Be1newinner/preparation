import type { Clock } from "../../../../shared/clock.ts";
import type { Posting, Transaction } from "../entities/transaction.ts";
import type { IdempotencyStore } from "./idempotency-store.ts";
import { EXTERNAL_ACCOUNT, type Ledger } from "./ledger.ts";

export class WalletService {
  private nextTransactionNumber = 1;
  private readonly reversedIds = new Set<string>();
  private readonly ledger: Ledger;
  private readonly requests: IdempotencyStore<Transaction>;
  private readonly clock: Clock;

  constructor(ledger: Ledger, requests: IdempotencyStore<Transaction>, clock: Clock) {
    this.ledger = ledger;
    this.requests = requests;
    this.clock = clock;
  }

  topUp(requestKey: string, accountId: string, amountPaise: number): Transaction {
    return this.move("top-up", requestKey, EXTERNAL_ACCOUNT, accountId, amountPaise);
  }

  transfer(requestKey: string, from: string, to: string, amountPaise: number): Transaction {
    if (from === to) throw new Error("Can't transfer to the same account");
    if (from === EXTERNAL_ACCOUNT || to === EXTERNAL_ACCOUNT) throw new Error("Not a user account");
    return this.move("transfer", requestKey, from, to, amountPaise);
  }

  /** History is never edited: a mistake is fixed by posting its opposite. */
  reverse(requestKey: string, transactionId: string): Transaction {
    return this.requests.run(requestKey, `reversal:${transactionId}`, () => {
      const original = this.ledger.find(transactionId);
      if (!original) throw new Error(`Unknown transaction ${transactionId}`);
      if (original.kind === "reversal") throw new Error("A reversal can't be reversed");
      if (this.reversedIds.has(transactionId)) throw new Error(`${transactionId} is already reversed`);
      const reversal = this.post("reversal", original.postings.map((p) => ({ ...p, amountPaise: -p.amountPaise })));
      this.reversedIds.add(transactionId);
      return reversal;
    });
  }

  private move(kind: Transaction["kind"], requestKey: string, from: string, to: string, amountPaise: number): Transaction {
    if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) throw new Error("Amount must be positive whole paise");
    return this.requests.run(requestKey, JSON.stringify([kind, from, to, amountPaise]), () =>
      this.post(kind, [
        { accountId: from, amountPaise: -amountPaise },
        { accountId: to, amountPaise },
      ]),
    );
  }

  private post(kind: Transaction["kind"], postings: Posting[]): Transaction {
    const transaction: Transaction = {
      id: `TX${this.nextTransactionNumber++}`,
      kind,
      postings,
      createdAtMs: this.clock.nowMs(),
    };
    this.ledger.post(transaction);
    return transaction;
  }
}
