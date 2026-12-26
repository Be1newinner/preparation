# 06 · Splitwise

## The question
A group shares expenses, split equally, by exact amounts or by percent. Show who owes what, settle up, and suggest the fewest payments.

## Design
- `Split` (strategy): amount → shares. Its contract: **shares add up to the exact amount**.
- `Group`: owns one net balance per member. That's all you need to settle up.
- `simplifyDebts`: a pure function, easy to test alone.

## Invariant
The balances always add up to 0. Every expense adds the full amount to the payer and takes the same total from the shares.

## Debt simplification
Match the biggest debtor with the biggest creditor. Each step settles at least one person, so at most **n − 1** payments. Re-sorting makes it O(n² log n), fine for a group; use two heaps for O(n log n).

**Be honest:** this greedy isn't always the true minimum. That problem is NP-hard (LC 465).

## Trade-offs to say
- Integer paise, with leftover paise given to the first people. ₹100 / 3 = 33.34 + 33.33 + 33.33.
- Net balances forget who owed whom. If the product must show pairs, store a pair map as well.

## Now add X
- **Split by shares (2:1:1):** one new `Split` class.
- **Delete an expense:** apply it in reverse from `expenses`.
- **Many currencies:** one balance map per currency.

## Say it out loud
"Each split type is a strategy that must return shares adding up to the total. The group keeps only net balances, which add up to zero, and simplifying is a greedy match of largest debtor and creditor."
