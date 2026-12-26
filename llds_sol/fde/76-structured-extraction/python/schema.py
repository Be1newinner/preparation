from collections.abc import Callable
from dataclasses import dataclass


class ShapeError(Exception):
    """Every problem at once, so one repair can fix them all. Each names the exact path."""

    def __init__(self, errors: list[str]) -> None:
        super().__init__("; ".join(errors))
        self.errors = errors


@dataclass(frozen=True)
class Schema[T]:
    """The seam: one schema per document type."""

    description: str  # shown to the model
    parse: Callable[[object], T]  # raises ShapeError
