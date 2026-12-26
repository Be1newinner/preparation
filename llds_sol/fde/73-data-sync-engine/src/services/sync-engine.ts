import type { ContactRepository } from "../repositories/contact-repository.ts";
import type { ContactSource } from "../sources/contact-source.ts";

export interface SyncReport {
  pages: number;
  applied: number;
}

export class SyncEngine {
  private readonly running = new Map<string, Promise<SyncReport>>();
  private readonly repository: ContactRepository;

  constructor(repository: ContactRepository) {
    this.repository = repository;
  }

  /** A second call while one is running joins it, so two runs can't fight over the cursor. */
  sync(source: ContactSource): Promise<SyncReport> {
    const current = this.running.get(source.name);
    if (current) return current;
    const run = this.pullChanges(source).finally(() => this.running.delete(source.name));
    this.running.set(source.name, run);
    return run;
  }

  /** Progress is saved page by page, so a crash loses at most one page of work. */
  private async pullChanges(source: ContactSource): Promise<SyncReport> {
    const report: SyncReport = { pages: 0, applied: 0 };
    let cursor = await this.repository.loadCursor(source.name);
    for (;;) {
      const page = await source.fetchChanges(cursor);
      if (page.hasMore && page.cursor === cursor) throw new Error(`${source.name} returned the same cursor twice`);
      const { applied } = await this.repository.savePage(source.name, page.contacts, page.cursor);
      report.pages++;
      report.applied += applied;
      cursor = page.cursor;
      if (!page.hasMore) return report;
    }
  }
}
