import asyncio
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[3] / "shared"))  # checks.py and clock.py

from checks import check, check_raises_async
from contact import Contact
from contact_repository import InMemoryContactRepository
from contact_source import Page
from sync_engine import SyncEngine, SyncReport

PAGE_SIZE = 2


class FakeCrm:
    """A CRM with a change log. The cursor is a position in it."""

    name = "fake-crm"

    def __init__(self) -> None:
        self.requested_cursors: list[str | None] = []
        self.fail_on_request: int | None = None
        self._changes: list[Contact] = []

    def record(self, *changes: Contact) -> None:
        self._changes.extend(changes)

    async def fetch_changes(self, cursor: str | None) -> Page:
        self.requested_cursors.append(cursor)
        await asyncio.sleep(0)  # like a real call, gives other tasks a turn
        if len(self.requested_cursors) == self.fail_on_request:
            raise TimeoutError("CRM timeout")
        start = int(cursor or 0)
        contacts = self._changes[start : start + PAGE_SIZE]
        end = start + len(contacts)
        return Page(contacts, str(end), has_more=end < len(self._changes))


class StuckCrm:
    name = "stuck"

    async def fetch_changes(self, cursor: str | None) -> Page:
        return Page([], "5", has_more=True)


async def main() -> None:
    crm = FakeCrm()
    repository = InMemoryContactRepository()
    engine = SyncEngine(repository)

    def emails() -> list[str]:
        return [c.email for c in repository.live_contacts()]

    crm.record(Contact("1", "asha@old.com", 100), Contact("2", "ravi@x.com", 100), Contact("3", "meera@x.com", 100))
    crm.fail_on_request = 2
    await check_raises_async("a crash on page 2", engine.sync(crm), TimeoutError, "CRM timeout")
    check("keeps page 1", emails(), ["asha@old.com", "ravi@x.com"])
    check("the next run continues there", await engine.sync(crm), SyncReport(pages=1, applied=1))
    check("it asked for the saved cursor", crm.requested_cursors, [None, "2", "2"])

    check("nothing new: nothing applied", await engine.sync(crm), SyncReport(pages=1, applied=0))

    crm.record(Contact("1", "asha@new.com", 200), Contact("2", "", 200, is_deleted=True))
    check("only the changes are pulled", await engine.sync(crm), SyncReport(pages=1, applied=2))
    check("updates and deletes are applied", emails(), ["asha@new.com", "meera@x.com"])

    crm.record(Contact("1", "asha@old.com", 100), Contact("2", "ravi@x.com", 150))
    check("late, older changes are ignored", (await engine.sync(crm)).applied, 0)
    check("so a deleted contact stays deleted", emails(), ["asha@new.com", "meera@x.com"])

    before = len(crm.requested_cursors)
    await asyncio.gather(engine.sync(crm), engine.sync(crm))
    check("two syncs at once share one run", len(crm.requested_cursors) - before, 1)

    first, second = asyncio.create_task(engine.sync(crm)), asyncio.create_task(engine.sync(crm))
    await asyncio.sleep(0)  # let both start
    first.cancel()
    await check_raises_async("one caller can give up", first, asyncio.CancelledError)
    check("and the other still gets its result", await second, SyncReport(pages=1, applied=0))

    await check_raises_async(
        "a cursor that never moves can't loop forever", engine.sync(StuckCrm()), RuntimeError, "same cursor"
    )


asyncio.run(main())
