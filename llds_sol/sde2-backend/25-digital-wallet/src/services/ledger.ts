import type { Transaction } from "../entities/transaction.ts";

/** Outside money (bank, UPI). The only account that may go below 0. */
export const EXTERNAL_ACCOUNT = "external";

export class InsufficientFundsError extends Error {}

/** Append-only. Balances are a cache of the postings and change only in post(). */
export class Ledger {
  private readonly balances = new Map<string, number>([[EXTERNAL_ACCOUNT, 0]]);
  private readonly transactions: Transaction[] = [];

  openAccount(accountId: string): void {
    if (this.balances.has(accountId)) throw new Error(`Account ${accountId} already exists`);
    this.balances.set(accountId, 0);
  }

  balanceOf(accountId: string): number {
    const balance = this.balances.get(accountId);
    if (balance === undefined) throw new Error(`Unknown account ${accountId}`);
    return balance;
  }

  /** Every check runs before the first write, so a transaction applies fully or not at all. */
  post(transaction: Transaction): void {
    const sum = transaction.postings.reduce((total, p) => total + p.amountPaise, 0);
    if (sum !== 0) throw new Error("Postings must add up to 0");
    for (const { accountId, amountPaise } of transaction.postings) {
      const after = this.balanceOf(accountId) + amountPaise;
      if (after < 0 && accountId !== EXTERNAL_ACCOUNT) {
        throw new InsufficientFundsError(`${accountId} doesn't have enough money`);
      }
    }
    for (const { accountId, amountPaise } of transaction.postings) {
      this.balances.set(accountId, this.balanceOf(accountId) + amountPaise);
    }
    this.transactions.push(transaction);
  }

  find(transactionId: string): Transaction | undefined {
    return this.transactions.find((t) => t.id === transactionId);
  }

  /** Newest first. */
  historyOf(accountId: string): Transaction[] {
    return this.transactions.filter((t) => t.postings.some((p) => p.accountId === accountId)).reverse();
  }

  /** Recomputes from history. Must always equal balanceOf(). */
  auditBalanceOf(accountId: string): number {
    return this.transactions
      .flatMap((t) => t.postings)
      .filter((p) => p.accountId === accountId)
      .reduce((total, p) => total + p.amountPaise, 0);
  }
}
