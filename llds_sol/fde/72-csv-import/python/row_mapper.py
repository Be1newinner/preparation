from collections.abc import Sequence
from typing import Any

from customer import Customer
from customer_mapping import FieldMapping


class RowError(Exception):
    """Holds every problem in the row, so the customer fixes the file once."""

    def __init__(self, errors: list[str]) -> None:
        super().__init__("; ".join(errors))
        self.errors = errors


class RowMapper:
    """Finds the columns once from the header, then converts each record."""

    def __init__(self, header: Sequence[str], mappings: Sequence[FieldMapping]) -> None:
        names = [name.strip().lower() for name in header]
        self._columns: list[tuple[FieldMapping, int]] = []
        missing: list[str] = []
        for mapping in mappings:
            index = next((i for i, name in enumerate(names) if name in mapping.headers), None)
            if index is None:
                missing.append(mapping.field)
            else:
                self._columns.append((mapping, index))
        if missing:
            raise ValueError(f"Missing columns: {', '.join(missing)}")

    def map(self, record: Sequence[str]) -> Customer:
        values: dict[str, Any] = {}
        errors: list[str] = []
        for mapping, index in self._columns:
            raw = record[index].strip() if index < len(record) else ""
            try:
                if not raw:
                    raise ValueError("is empty")
                values[mapping.field] = mapping.parse(raw)
            except ValueError as error:
                errors.append(f"{mapping.field}: {error}")
        if errors:
            raise RowError(errors)
        return Customer(**values)
