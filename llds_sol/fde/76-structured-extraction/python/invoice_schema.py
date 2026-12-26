import re
from datetime import date

from invoice import Invoice, InvoiceLine
from schema import Schema, ShapeError

DESCRIPTION = (
    '{ "invoice_number": string, "issued_on": "YYYY-MM-DD", '
    '"lines": [{ "description": string, "amount_paise": integer }], "total_paise": integer }'
)


class _Reader:
    """Reads typed values out of untrusted JSON and collects every problem on the way."""

    def __init__(self) -> None:
        self.errors: list[str] = []

    def text(self, value: object, path: str) -> str:
        if isinstance(value, str) and value.strip():
            return value
        self.errors.append(f"{path}: must be text")
        return ""

    def paise(self, value: object, path: str) -> int:
        # bool is a kind of int in Python, so isinstance alone would accept true
        if isinstance(value, int) and not isinstance(value, bool) and value >= 0:
            return value
        self.errors.append(f"{path}: must be a whole number, 0 or more")
        return 0

    def date(self, value: object, path: str) -> date:
        # The pattern first: fromisoformat also accepts 20260105 and 2026-W01-1
        if isinstance(value, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
            try:
                return date.fromisoformat(value)
            except ValueError:
                pass
        self.errors.append(f"{path}: must be a real date, YYYY-MM-DD")
        return date.min

    def line(self, value: object, path: str) -> InvoiceLine:
        if not isinstance(value, dict):
            self.errors.append(f"{path}: must be an object")
            value = {"description": "-", "amount_paise": 0}  # one error for this line is enough
        return InvoiceLine(
            self.text(value.get("description"), f"{path}.description"),
            self.paise(value.get("amount_paise"), f"{path}.amount_paise"),
        )

    def lines(self, value: object, path: str) -> tuple[InvoiceLine, ...]:
        if not isinstance(value, list) or not value:
            self.errors.append(f"{path}: must have at least one line")
            return ()
        return tuple(self.line(line, f"{path}[{i}]") for i, line in enumerate(value))


def parse_invoice(value: object) -> Invoice:
    if not isinstance(value, dict):
        raise ShapeError(["the answer must be a JSON object"])
    reader = _Reader()
    invoice = Invoice(
        invoice_number=reader.text(value.get("invoice_number"), "invoice_number"),
        issued_on=reader.date(value.get("issued_on"), "issued_on"),
        lines=reader.lines(value.get("lines"), "lines"),
        total_paise=reader.paise(value.get("total_paise"), "total_paise"),
    )
    if reader.errors:
        raise ShapeError(reader.errors)  # the placeholder values above never get out
    return invoice


INVOICE_SCHEMA = Schema(DESCRIPTION, parse_invoice)
