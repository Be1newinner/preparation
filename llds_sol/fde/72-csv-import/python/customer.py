from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True)
class Customer:
    external_id: str
    email: str
    signed_up_on: date
