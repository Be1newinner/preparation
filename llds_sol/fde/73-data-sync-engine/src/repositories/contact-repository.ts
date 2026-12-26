import type { Contact } from "../entities/contact.ts";

export interface ContactRepository {
  /** Writes the contacts and the cursor together: both or neither. */
  savePage(sourceName: string, contacts: Contact[], cursor: string): Promise<{ applied: number }>;
  loadCursor(sourceName: string): Promise<string | null>;
}

export class InMemoryContactRepository implements ContactRepository {
  private readonly contacts = new Map<string, Contact>();
  private readonly cursors = new Map<string, string>();

  async savePage(sourceName: string, contacts: Contact[], cursor: string): Promise<{ applied: number }> {
    let applied = 0;
    for (const contact of contacts) {
      const key = `${sourceName}:${contact.id}`;
      const current = this.contacts.get(key);
      if (current && current.updatedAtMs >= contact.updatedAtMs) continue; // we already have this or newer
      this.contacts.set(key, contact); // deletes are kept as tombstones, so an old update can't bring them back
      applied++;
    }
    this.cursors.set(sourceName, cursor);
    return { applied };
  }

  async loadCursor(sourceName: string): Promise<string | null> {
    return this.cursors.get(sourceName) ?? null;
  }

  liveContacts(): Contact[] {
    return [...this.contacts.values()].filter((c) => !c.isDeleted);
  }
}
