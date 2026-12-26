export interface PaymentGateway {
  /** Rejects when the payment fails. */
  charge(reference: string, amountPaise: number): Promise<void>;
  refund(reference: string): Promise<void>;
}
