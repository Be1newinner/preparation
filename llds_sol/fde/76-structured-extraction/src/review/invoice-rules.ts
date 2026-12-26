import type { Invoice } from "../entities/invoice.ts";
import type { ReviewRule } from "./review-rule.ts";

/** The right shape can still hold wrong values. These compare them with each other and the source. */
const totalMatchesLines: ReviewRule<Invoice> = ({ lines, totalPaise }) => {
  const sumPaise = lines.reduce((sum, line) => sum + line.amountPaise, 0);
  return sumPaise === totalPaise ? null : `lines add up to ${sumPaise}, total says ${totalPaise}`;
};

const numberIsInSource: ReviewRule<Invoice> = ({ invoiceNumber }, sourceText) =>
  sourceText.includes(invoiceNumber) ? null : `invoice number ${invoiceNumber} is not in the document`;

export const invoiceRules: ReviewRule<Invoice>[] = [totalMatchesLines, numberIsInSource];
