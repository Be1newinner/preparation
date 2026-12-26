# 25 · Digital Wallet / Ledger

## The question
Users add money, send it to each other and see their history. A balance never goes below zero, and a request sent twice moves money once.

## Design
- `Transaction`: immutable, a list of postings that add up to 0 (**double entry**).
- `Ledger`: append-only. The only place balances change.
- `IdempotencyStore`: request key → first result.
- `WalletService`: the use cases.

## Invariants
1. Each transaction adds up to 0, so all accounts together always add up to 0. Outside money is an account too.
2. A balance always equals the sum of its postings (`auditBalanceOf` proves it).
3. Each request key moves money at most once.

## Trade-offs to say
- Integer paise, never floats: `0.1 + 0.2 !== 0.3`.
- **With a database:** one transaction that saves the idempotency key (unique index), locks both accounts and writes the postings. Lock accounts **in id order**, or A→B and B→A at the same time can deadlock.
- Same key with a different amount is an error, not a silent replay.
- A reversal fails if the receiver has already spent the money. The business must choose: allow a negative balance, or raise a dispute.

## Now add X
- **Fees:** a third posting to a `fees` account. Still adds up to 0.
- **Holds (authorise, then capture):** a `held` account per user.

## Say it out loud
"I use double entry: every transaction is a set of postings that add up to zero and is never edited. Retries are safe because each request carries a key and I return the first result."
