import type { Customer } from "./customer.ts";

export interface CustomerRepository {
  /** Insert or update by externalId, so importing a row twice changes nothing. */
  upsertMany(customers: Customer[]): Promise<void>;
}

export class InMemoryCustomerRepository implements CustomerRepository {
  readonly customers = new Map<string, Customer>();

  async upsertMany(customers: Customer[]): Promise<void> {
    for (const customer of customers) this.customers.set(customer.externalId, customer);
  }
}
