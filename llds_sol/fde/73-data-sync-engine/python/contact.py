from dataclasses import dataclass


@dataclass(frozen=True)
class Contact:
    id: str
    email: str
    updated_at: float
    is_deleted: bool = False  # a tombstone: the CRM says this contact was deleted
