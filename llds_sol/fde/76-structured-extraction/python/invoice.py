from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True)
class InvoiceLine:
    description: str
    amount_paise: int


@dataclass(frozen=True)
class Invoice:
    invoice_number: str
    issued_on: date
    lines: tuple[InvoiceLine, ...]
    total_paise: int
