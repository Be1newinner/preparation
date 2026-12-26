import csv
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field

from customer import Customer
from customer_mapping import FieldMapping
from row_mapper import RowError, RowMapper
from stores import CheckpointStore, CustomerRepository


@dataclass(frozen=True)
class RejectedRow:
    row: int  # 1 is the first row after the header
    errors: list[str]


@dataclass
class ImportReport:
    skipped: int  # rows finished by an earlier run
    imported: int = 0
    rejected: list[RejectedRow] = field(default_factory=list)


class CsvImporter:
    def __init__(
        self,
        mappings: Sequence[FieldMapping],
        customers: CustomerRepository,
        checkpoints: CheckpointStore,
        batch_size: int,
    ) -> None:
        self._mappings = mappings
        self._customers = customers
        self._checkpoints = checkpoints
        self._batch_size = batch_size

    def run(self, import_id: str, lines: Iterable[str]) -> ImportReport:
        """Use the same import_id to resume. Bad rows are reported; good rows still go in.

        Pass a file opened with encoding="utf-8-sig" (Excel writes a BOM) and newline=""
        (so line breaks inside quotes survive). It is read line by line, never all at once.
        """
        rows_done = self._checkpoints.load(import_id)
        report = ImportReport(skipped=rows_done)
        # strict: a quote that never closes is an error instead of one huge field
        records = (record for record in csv.reader(lines, strict=True) if record)  # a blank line is []
        header = next(records, None)
        if header is None:
            raise ValueError("The file is empty")
        mapper = RowMapper(header, self._mappings)

        batch: list[Customer] = []
        row = 0
        for row, record in enumerate(records, start=1):
            if row <= rows_done:
                continue
            try:
                batch.append(mapper.map(record))
            except RowError as error:
                report.rejected.append(RejectedRow(row, error.errors))
            if len(batch) >= self._batch_size:
                self._save(import_id, batch, row, report)
                batch = []
        if row > rows_done:
            self._save(import_id, batch, row, report)
        return report

    def _save(self, import_id: str, batch: list[Customer], row: int, report: ImportReport) -> None:
        self._customers.upsert_many(batch)
        # Saved after the write: a crash in between repeats a batch, which upsert makes harmless
        self._checkpoints.save(import_id, row)
        report.imported += len(batch)
