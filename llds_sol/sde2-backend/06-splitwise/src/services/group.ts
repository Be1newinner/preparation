import type { Expense, Payment } from "../entities/expense.ts";
import type { Split } from "../strategies/split.ts";
import { simplifyDebts } from "./simplify-debts.ts";

/** Invariant: the net balances always add up to 0. */
export class Group {
  /** Positive = the group owes them. Negative = they owe the group. */
  private readonly netPaise: Map<string, number>;
  private readonly expenses: Expense[] = [];

  constructor(memberIds: string[]) {
    this.netPaise = new Map(memberIds.map((id) => [id, 0]));
  }

  addExpense(description: string, paidBy: string, amountPaise: number, split: Split): Expense {
    this.assertAmount(amountPaise);
    const shares = split.shares(amountPaise);
    // Check everyone first, so a bad expense changes nothing
    [paidBy, ...shares.map((s) => s.userId)].forEach((id) => this.assertMember(id));

    this.adjust(paidBy, amountPaise);
    for (const share of shares) this.adjust(share.userId, -share.amountPaise);
    const expense: Expense = { description, paidBy, amountPaise, shares };
    this.expenses.push(expense);
    return expense;
  }

  settleUp({ from, to, amountPaise }: Payment): void {
    this.assertAmount(amountPaise);
    this.assertMember(from);
    this.assertMember(to);
    this.adjust(from, amountPaise);
    this.adjust(to, -amountPaise);
  }

  balanceOf(userId: string): number {
    this.assertMember(userId);
    return this.netPaise.get(userId)!;
  }

  history(): readonly Expense[] {
    return this.expenses;
  }

  suggestedPayments(): Payment[] {
    return simplifyDebts(this.netPaise);
  }

  private adjust(userId: string, deltaPaise: number): void {
    this.netPaise.set(userId, this.netPaise.get(userId)! + deltaPaise);
  }

  private assertMember(userId: string): void {
    if (!this.netPaise.has(userId)) throw new Error(`${userId} is not in this group`);
  }

  private assertAmount(amountPaise: number): void {
    if (!Number.isInteger(amountPaise) || amountPaise <= 0) throw new Error("Amount must be positive whole paise");
  }
}
