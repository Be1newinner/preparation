import type { Contact } from "../entities/contact.ts";

export interface Page {
  contacts: Contact[];
  /** Where to continue. Keep it even on the last page: the next sync starts here. */
  cursor: string;
  hasMore: boolean;
}

/** The seam: one adapter per CRM. A null cursor means from the beginning. */
export interface ContactSource {
  readonly name: string;
  fetchChanges(cursor: string | null): Promise<Page>;
}
