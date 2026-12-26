export interface CheckpointStore {
  /** Number of data rows already finished. */
  load(importId: string): Promise<number>;
  save(importId: string, rowsDone: number): Promise<void>;
}

export class InMemoryCheckpointStore implements CheckpointStore {
  private readonly rowsDone = new Map<string, number>();

  async load(importId: string): Promise<number> {
    return this.rowsDone.get(importId) ?? 0;
  }

  async save(importId: string, rowsDone: number): Promise<void> {
    this.rowsDone.set(importId, rowsDone);
  }
}
