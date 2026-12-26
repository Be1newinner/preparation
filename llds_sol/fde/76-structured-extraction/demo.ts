import { check } from "../../shared/check.ts";
import { Extractor } from "./src/extraction/extractor.ts";
import { invoiceRules } from "./src/review/invoice-rules.ts";
import { invoiceSchema } from "./src/validation/invoice-schema.ts";

const SOURCE = "INVOICE INV-7, 5 Jan 2026. Design ₹100.00, Hosting ₹50.00. Total ₹150.00";
const invoice = {
  invoiceNumber: "INV-7",
  issuedOn: "2026-01-05",
  lines: [
    { description: "Design", amountPaise: 10000 },
    { description: "Hosting", amountPaise: 5000 },
  ],
  totalPaise: 15000,
};

/** Gives these answers in order and records the prompts, so no LLM is needed. */
async function extractWith(...answers: unknown[]) {
  const prompts: string[] = [];
  const model = {
    complete: async (prompt: string) => {
      const answer = answers[prompts.length];
      prompts.push(prompt);
      return typeof answer === "string" ? answer : JSON.stringify(answer);
    },
  };
  const result = await new Extractor(model, invoiceSchema, invoiceRules, 2).extract(SOURCE);
  return { result, prompts };
}

const clean = await extractWith(invoice);
check("a clean answer is accepted", clean.result, { status: "accepted", value: invoice, attempts: 1 });
const fenced = await extractWith("Here you go:\n```json\n" + JSON.stringify(invoice) + "\n```");
check("JSON inside a code fence is fine", fenced.result.status, "accepted");

const repaired = await extractWith({ ...invoice, issuedOn: "2026-02-31", totalPaise: "150" }, invoice);
check("a wrong shape is repaired on the second try", [repaired.result.status, repaired.result.attempts], ["accepted", 2]);
check(
  "the model is told every problem at once",
  ["issuedOn: must be a real date", "totalPaise: must be a whole number"].every((e) => repaired.prompts[1].includes(e)),
  true,
);

const hopeless = await extractWith("Sorry, I can't.", { ...invoice, lines: [{ description: "" }] });
check("it gives up after maxAttempts, with the reasons", hopeless.result, {
  status: "failed",
  errors: ["lines[0].description: must be text", "lines[0].amountPaise: must be a whole number, 0 or more"],
  attempts: 2,
});

const wrongTotal = await extractWith({ ...invoice, totalPaise: 99900 });
check("a total that doesn't add up goes to a person", wrongTotal.result.status === "needs-review" && wrongTotal.result.reasons, ["lines add up to 15000, total says 99900"]);
check("and isn't sent back to the model", wrongTotal.prompts.length, 1);
const invented = await extractWith({ ...invoice, invoiceNumber: "INV-8" });
check("an invented number is caught", invented.result.status === "needs-review" && invented.result.reasons, ["invoice number INV-8 is not in the document"]);
