import json
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[3] / "shared"))  # checks.py

from datetime import date
from typing import Any

from checks import check
from extractor import Accepted, Extraction, Extractor, Failed, NeedsReview
from invoice import Invoice, InvoiceLine
from invoice_schema import INVOICE_SCHEMA
from review_rules import INVOICE_RULES

SOURCE = "INVOICE INV-7, 5 Jan 2026. Design ₹100.00, Hosting ₹50.00. Total ₹150.00"
ANSWER: dict[str, Any] = {
    "invoice_number": "INV-7",
    "issued_on": "2026-01-05",
    "lines": [
        {"description": "Design", "amount_paise": 10000},
        {"description": "Hosting", "amount_paise": 5000},
    ],
    "total_paise": 15000,
}
INVOICE = Invoice("INV-7", date(2026, 1, 5), (InvoiceLine("Design", 10000), InvoiceLine("Hosting", 5000)), 15000)


class ScriptedModel:
    """Gives these answers in order and records the prompts, so no LLM is needed."""

    def __init__(self, *answers: object) -> None:
        self._answers = iter(answers)
        self.prompts: list[str] = []

    def complete(self, prompt: str) -> str:
        self.prompts.append(prompt)
        answer = next(self._answers)
        return answer if isinstance(answer, str) else json.dumps(answer)


def extract_with(*answers: object) -> tuple[Extraction[Invoice], list[str]]:
    model = ScriptedModel(*answers)
    return Extractor(model, INVOICE_SCHEMA, INVOICE_RULES, max_attempts=2).extract(SOURCE), model.prompts


accepted = Accepted(INVOICE, attempts=1)
check("a clean answer is accepted, with real types", extract_with(ANSWER)[0], accepted)
fenced = f"Here you go:\n```json\n{json.dumps(ANSWER)}\n```"
check("JSON inside a code fence is fine", extract_with(fenced)[0], accepted)

result, prompts = extract_with(ANSWER | {"issued_on": "2026-02-31", "total_paise": True}, ANSWER)
check("a wrong shape is repaired on the second try", result, Accepted(INVOICE, attempts=2))
problems = ["issued_on: must be a real date", "total_paise: must be a whole number"]
check("the model is told every problem at once", all(p in prompts[1] for p in problems), True)

result, _ = extract_with("Sorry, I can't.", ANSWER | {"lines": [{"description": ""}, "Hosting"]})
check(
    "it gives up after max_attempts, with the reasons",
    result,
    Failed(
        [
            "lines[0].description: must be text",
            "lines[0].amount_paise: must be a whole number, 0 or more",
            "lines[1]: must be an object",
        ],
        attempts=2,
    ),
)

result, prompts = extract_with(ANSWER | {"total_paise": 99900})
check(
    "a total that doesn't add up goes to a person",
    isinstance(result, NeedsReview) and result.reasons,
    ["lines add up to 15000, total says 99900"],
)
check("and isn't sent back to the model", len(prompts), 1)
result, _ = extract_with(ANSWER | {"invoice_number": "INV-8"})
check(
    "an invented number is caught",
    isinstance(result, NeedsReview) and result.reasons,
    ["invoice number INV-8 is not in the document"],
)
