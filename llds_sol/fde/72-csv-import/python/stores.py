from collections.abc import Sequence
from typing import Protocol

from customer import Customer


class CustomerRepository(Protocol):
    def upsert_many(self, customers: Sequence[Customer]) -> None:
        """Insert or update by external_id, so importing a row twice changes nothing."""
        ...


class CheckpointStore(Protocol):
    """Remembers how many data rows of an import are already finished."""

    def load(self, import_id: str) -> int: ...

    def save(self, import_id: str, rows_done: int) -> None: ...


class InMemoryCustomerRepository:
    def __init__(self) -> None:
        self.customers: dict[str, Customer] = {}

    def upsert_many(self, customers: Sequence[Customer]) -> None:
        self.customers.update({c.external_id: c for c in customers})


class InMemoryCheckpointStore:
    def __init__(self) -> None:
        self._rows_done: dict[str, int] = {}

    def load(self, import_id: str) -> int:
        return self._rows_done.get(import_id, 0)

    def save(self, import_id: str, rows_done: int) -> None:
        self._rows_done[import_id] = rows_done
