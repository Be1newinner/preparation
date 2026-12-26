export interface Contact {
  id: string;
  email: string;
  updatedAtMs: number;
  /** A tombstone: the CRM says this contact was deleted. */
  isDeleted: boolean;
}
