import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime


@dataclass(frozen=True)
class FieldMapping:
    field: str  # a field of Customer
    headers: frozenset[str]  # every header this customer might use, in lower case
    parse: Callable[[str], object]  # returns the clean value, or raises ValueError with a message they can act on


def parse_email(raw: str) -> str:
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", raw):
        raise ValueError(f'"{raw}" is not an email')
    return raw.lower()


def parse_date(raw: str) -> date:
    """Accepts 2026-12-31 and 31/12/2026. strptime refuses dates that don't exist, like 31/02."""
    for date_format in ("%Y-%m-%d", "%d/%m/%Y"):
        try:
            return datetime.strptime(raw, date_format).date()
        except ValueError:
            continue
    raise ValueError(f'"{raw}" is not a date (use DD/MM/YYYY)')


# The seam: a new customer is a new mapping, not new import code
CUSTOMER_MAPPING = [
    FieldMapping("external_id", frozenset({"id", "customer id", "cust_id"}), str),
    FieldMapping("email", frozenset({"email", "e-mail", "email address"}), parse_email),
    FieldMapping("signed_up_on", frozenset({"signup date", "signed up", "created"}), parse_date),
]
