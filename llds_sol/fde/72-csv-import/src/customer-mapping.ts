import type { Customer } from "./customer.ts";

export interface FieldMapping {
  field: keyof Customer;
  /** Every header this customer might use. */
  headers: string[];
  /** Returns the clean value, or throws with a message the customer can act on. */
  parse(raw: string): string;
}

function parseEmail(raw: string): string {
  const email = raw.toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error(`"${raw}" is not an email`);
  return email;
}

/** Accepts 2026-12-31 and 31/12/2026. Rejects real-looking dates that don't exist, like 31/02. */
function parseDate(raw: string): string {
  const dayFirst = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const iso = dayFirst ? `${dayFirst[3]}-${dayFirst[2].padStart(2, "0")}-${dayFirst[1].padStart(2, "0")}` : raw;
  const date = new Date(`${iso}T00:00:00Z`);
  const isReal = /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso);
  if (!isReal) throw new Error(`"${raw}" is not a date (use DD/MM/YYYY)`);
  return iso;
}

/** The seam: a new customer is a new mapping, not new import code. */
export const customerMapping: FieldMapping[] = [
  { field: "externalId", headers: ["id", "customer id", "cust_id"], parse: (raw) => raw },
  { field: "email", headers: ["email", "e-mail", "email address"], parse: parseEmail },
  { field: "signedUpOn", headers: ["signup date", "signed up", "created"], parse: parseDate },
];
