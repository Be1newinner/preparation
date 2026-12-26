import csv
import io
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[3] / "shared"))  # checks.py and clock.py

from collections.abc import Sequence
from datetime import date

from checks import check, check_raises
from csv_importer import CsvImporter, RejectedRow
from customer import Customer
from customer_mapping import CUSTOMER_MAPPING
from stores import InMemoryCheckpointStore, InMemoryCustomerRepository

FILE = """Signed Up,Cust_ID,E-mail,Notes
31/12/2025,c1, Asha@Example.com ,vip
31/02/2026,c2,not-an-email,
2026-01-05,c3,ravi@example.com,

2026-01-06,c4,meera@example.com,
"""


def open_file(text: str) -> io.StringIO:
    return io.StringIO(text, newline="")


repository = InMemoryCustomerRepository()
checkpoints = InMemoryCheckpointStore()
importer = CsvImporter(CUSTOMER_MAPPING, repository, checkpoints, batch_size=2)

report = importer.run("import-1", open_file(FILE))
check("good rows go in even when others are bad", report.imported, 3)
check(
    "a bad row lists every problem",
    report.rejected,
    [RejectedRow(2, ['email: "not-an-email" is not an email', 'signed_up_on: "31/02/2026" is not a date (use DD/MM/YYYY)'])],
)
check(
    "columns are mapped and values cleaned",
    repository.customers["c1"],
    Customer("c1", "asha@example.com", date(2025, 12, 31)),
)

importer.run("import-2", open_file(FILE))
check("importing the same file again adds nothing", len(repository.customers), 3)

excel_bytes = '\ufeffid,notes,email,created\r\n"a,1","two\nlines ""quoted""",a@b.co,2026-01-05\r\n'.encode()
excel_file = io.TextIOWrapper(io.BytesIO(excel_bytes), encoding="utf-8-sig", newline="")
check("a BOM, quoted commas, quotes and line breaks are fine", importer.run("excel", excel_file).imported, 1)
check("the comma stays in the value", "a,1" in repository.customers, True)


class CrashingRepository(InMemoryCustomerRepository):
    is_crashing = True

    def upsert_many(self, customers: Sequence[Customer]) -> None:
        if self.is_crashing and any(c.external_id == "c4" for c in customers):
            raise ConnectionError("connection lost")
        super().upsert_many(customers)


crashing = CrashingRepository()
unlucky = CsvImporter(CUSTOMER_MAPPING, crashing, checkpoints, batch_size=2)
check_raises("a crash stops the import", lambda: unlucky.run("import-3", open_file(FILE)), ConnectionError)
crashing.is_crashing = False
resumed = unlucky.run("import-3", open_file(FILE))
check(
    "the next run resumes after the last saved batch",
    (resumed.skipped, resumed.imported, len(crashing.customers)),
    (3, 1, 3),
)

check_raises(
    "missing columns fail before any row",
    lambda: importer.run("import-4", open_file("id,name\n1,x\n")),
    ValueError,
    "email, signed_up_on",
)
check_raises("an empty file is an error", lambda: importer.run("import-5", open_file("")), ValueError, "empty")
check_raises(
    "a quote that never closes is an error",
    lambda: importer.run("import-6", open_file('id,email,created\n"1,a@b.co,2026-01-05\n')),
    csv.Error,
)
