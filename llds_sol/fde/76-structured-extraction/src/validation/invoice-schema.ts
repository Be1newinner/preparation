import type { Invoice } from "../entities/invoice.ts";
import type { Schema, Validated } from "./schema.ts";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const isPaise = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

function isRealDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Reports every problem at once, so one repair can fix them all. */
export const invoiceSchema: Schema<Invoice> = {
  description:
    '{ "invoiceNumber": string, "issuedOn": "YYYY-MM-DD", "lines": [{ "description": string, "amountPaise": integer }], "totalPaise": integer }',

  validate(value: unknown): Validated<Invoice> {
    if (!isObject(value)) return { ok: false, errors: ["the answer must be a JSON object"] };
    const { invoiceNumber, issuedOn, lines, totalPaise } = value;
    const errors: string[] = [];
    if (!isText(invoiceNumber)) errors.push("invoiceNumber: must be text");
    if (!isRealDate(issuedOn)) errors.push("issuedOn: must be a real date, YYYY-MM-DD");
    if (!isPaise(totalPaise)) errors.push("totalPaise: must be a whole number, 0 or more");

    if (!Array.isArray(lines) || lines.length === 0) {
      errors.push("lines: must have at least one line");
    } else {
      lines.forEach((line: unknown, i) => {
        if (!isObject(line)) return void errors.push(`lines[${i}]: must be an object`);
        if (!isText(line.description)) errors.push(`lines[${i}].description: must be text`);
        if (!isPaise(line.amountPaise)) errors.push(`lines[${i}].amountPaise: must be a whole number, 0 or more`);
      });
    }
    return errors.length > 0 ? { ok: false, errors } : { ok: true, value: value as unknown as Invoice };
  },
};
