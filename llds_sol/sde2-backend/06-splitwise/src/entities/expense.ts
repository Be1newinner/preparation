export interface Share {
  userId: string;
  amountPaise: number;
}

export interface Expense {
  description: string;
  paidBy: string;
  amountPaise: number;
  shares: Share[];
}

export interface Payment {
  from: string;
  to: string;
  amountPaise: number;
}
