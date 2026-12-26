import type { Payment } from "../entities/expense.ts";

/**
 * Matches the biggest debtor with the biggest creditor until everyone is at zero.
 * Every step settles at least one person, so n people need at most n - 1 payments.
 */
export function simplifyDebts(netPaise: ReadonlyMap<string, number>): Payment[] {
  const people = [...netPaise].map(([userId, paise]) => ({ userId, paise }));
  const payments: Payment[] = [];

  for (;;) {
    people.sort((a, b) => a.paise - b.paise);
    const debtor = people[0];
    const creditor = people[people.length - 1];
    if (!debtor || debtor.paise === 0) return payments;

    const amountPaise = Math.min(-debtor.paise, creditor.paise);
    debtor.paise += amountPaise;
    creditor.paise -= amountPaise;
    payments.push({ from: debtor.userId, to: creditor.userId, amountPaise });
  }
}
