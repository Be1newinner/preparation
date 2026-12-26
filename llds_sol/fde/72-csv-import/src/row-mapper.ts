import type { Customer } from "./customer.ts";
import type { FieldMapping } from "./customer-mapping.ts";

export type RowResult = { ok: true; customer: Customer } | { ok: false; errors: string[] };

/** Finds the columns once from the header, then converts each record. */
export class RowMapper {
  private readonly columns: { mapping: FieldMapping; index: number }[];

  constructor(headerRecord: string[], mappings: FieldMapping[]) {
    const headers = headerRecord.map((h) => h.trim().toLowerCase());
    this.columns = mappings.map((mapping) => ({
      mapping,
      index: headers.findIndex((header) => mapping.headers.includes(header)),
    }));
    const missing = this.columns.filter((c) => c.index === -1).map((c) => c.mapping.field);
    if (missing.length > 0) throw new Error(`Missing columns: ${missing.join(", ")}`);
  }

  /** Collects every problem in the row, so the customer fixes the file once. */
  map(record: string[]): RowResult {
    const values: Partial<Customer> = {};
    const errors: string[] = [];
    for (const { mapping, index } of this.columns) {
      const raw = (record[index] ?? "").trim();
      try {
        if (raw === "") throw new Error("is empty");
        values[mapping.field] = mapping.parse(raw);
      } catch (error) {
        errors.push(`${mapping.field}: ${(error as Error).message}`);
      }
    }
    return errors.length > 0 ? { ok: false, errors } : { ok: true, customer: values as Customer };
  }
}
