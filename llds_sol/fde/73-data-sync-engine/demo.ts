import { check, checkRejects } from "../../shared/check.ts";
import type { Contact } from "./src/entities/contact.ts";
import { InMemoryContactRepository } from "./src/repositories/contact-repository.ts";
import { SyncEngine } from "./src/services/sync-engine.ts";
import type { ContactSource } from "./src/sources/contact-source.ts";

const PAGE_SIZE = 2;

/** A CRM with a change log. The cursor is a position in it. */
class FakeCrm implements ContactSource {
  readonly name = "fake-crm";
  readonly requestedCursors: (string | null)[] = [];
  failOnRequest = -1;
  private readonly changes: Contact[] = [];

  record(id: string, email: string, updatedAtMs: number, isDeleted = false): void {
    this.changes.push({ id, email, updatedAtMs, isDeleted });
  }

  async fetchChanges(cursor: string | null) {
    this.requestedCursors.push(cursor);
    if (this.requestedCursors.length === this.failOnRequest) throw new Error("CRM timeout");
    const start = Number(cursor ?? 0);
    const contacts = this.changes.slice(start, start + PAGE_SIZE);
    const end = start + contacts.length;
    return { contacts, cursor: String(end), hasMore: end < this.changes.length };
  }
}

const crm = new FakeCrm();
const repository = new InMemoryContactRepository();
const engine = new SyncEngine(repository);
const emails = () => repository.liveContacts().map((c) => c.email);

crm.record("1", "asha@old.com", 100);
crm.record("2", "ravi@x.com", 100);
crm.record("3", "meera@x.com", 100);
crm.failOnRequest = 2;
await checkRejects("a crash on page 2", () => engine.sync(crm), /CRM timeout/);
check("keeps page 1", emails(), ["asha@old.com", "ravi@x.com"]);
check("the next run continues there", await engine.sync(crm), { pages: 1, applied: 1 });
check("it asked for the saved cursor", crm.requestedCursors, [null, "2", "2"]);

check("nothing new: nothing applied", await engine.sync(crm), { pages: 1, applied: 0 });

crm.record("1", "asha@new.com", 200);
crm.record("2", "", 200, true);
check("only the changes are pulled", await engine.sync(crm), { pages: 1, applied: 2 });
check("updates and deletes are applied", emails(), ["asha@new.com", "meera@x.com"]);

crm.record("1", "asha@old.com", 100);
crm.record("2", "ravi@x.com", 150);
check("late, older changes are ignored", (await engine.sync(crm)).applied, 0);
check("so a deleted contact stays deleted", emails(), ["asha@new.com", "meera@x.com"]);

const before = crm.requestedCursors.length;
await Promise.all([engine.sync(crm), engine.sync(crm)]);
check("two syncs at once share one run", crm.requestedCursors.length - before, 1);

const stuck: ContactSource = { name: "stuck", fetchChanges: async () => ({ contacts: [], cursor: "5", hasMore: true }) };
await checkRejects("a cursor that never moves can't loop forever", () => engine.sync(stuck), /same cursor/);
