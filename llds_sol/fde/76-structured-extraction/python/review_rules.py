"""The right shape can still hold wrong values. These compare them with each other and the source."""

from collections.abc import Callable

from invoice import Invoice

# Returns a reason for a person to look at it, or None when it's fine
type ReviewRule[T] = Callable[[T, str], str | None]


def total_matches_lines(invoice: Invoice, _source_text: str) -> str | None:
    total = sum(line.amount_paise for line in invoice.lines)
    if total == invoice.total_paise:
        return None
    return f"lines add up to {total}, total says {invoice.total_paise}"


def number_is_in_source(invoice: Invoice, source_text: str) -> str | None:
    if invoice.invoice_number in source_text:
        return None
    return f"invoice number {invoice.invoice_number} is not in the document"


INVOICE_RULES: list[ReviewRule[Invoice]] = [total_matches_lines, number_is_in_source]
