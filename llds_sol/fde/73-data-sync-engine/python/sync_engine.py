import asyncio
from dataclasses import dataclass

from contact_repository import ContactRepository
from contact_source import ContactSource


@dataclass(frozen=True)
class SyncReport:
    pages: int
    applied: int


class SyncEngine:
    def __init__(self, repository: ContactRepository) -> None:
        self._repository = repository
        self._running: dict[str, asyncio.Task[SyncReport]] = {}

    async def sync(self, source: ContactSource) -> SyncReport:
        """A second call while one is running joins it, so two runs can't fight over the cursor."""
        run = self._running.get(source.name)
        if run is None:
            run = asyncio.create_task(self._pull_changes(source))
            self._running[source.name] = run
            run.add_done_callback(lambda _: self._running.pop(source.name))
        # shield: when one caller is cancelled, the others still get their result
        return await asyncio.shield(run)

    async def _pull_changes(self, source: ContactSource) -> SyncReport:
        """Progress is saved page by page, so a crash loses at most one page of work."""
        pages = applied = 0
        cursor = await self._repository.load_cursor(source.name)
        while True:
            page = await source.fetch_changes(cursor)
            if page.has_more and page.cursor == cursor:
                raise RuntimeError(f"{source.name} returned the same cursor twice")
            applied += await self._repository.save_page(source.name, page.contacts, page.cursor)
            pages += 1
            cursor = page.cursor
            if not page.has_more:
                return SyncReport(pages, applied)
