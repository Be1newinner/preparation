/** Positive = money in, negative = money out. */
export interface Posting {
  accountId: string;
  amountPaise: number;
}

/** Immutable. The postings of one transaction always add up to 0. */
export interface Transaction {
  id: string;
  kind: "top-up" | "transfer" | "reversal";
  postings: readonly Posting[];
  createdAtMs: number;
}
