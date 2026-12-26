export interface PaymentGateway {
  /** Resolves false when declined; rejects when the gateway itself fails. */
  charge(orderId: string, amountPaise: number): Promise<boolean>;
}
