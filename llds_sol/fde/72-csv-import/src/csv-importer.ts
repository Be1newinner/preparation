import type { CheckpointStore } from "./checkpoint-store.ts";
import { parseCsv } from "./csv-parser.ts";
import type { Customer } from "./customer.ts";
import type { FieldMapping } from "./customer-mapping.ts";
import type { CustomerRepository } from "./customer-repository.ts";
import { RowMapper } from "./row-mapper.ts";

export interface ImportReport {
  imported: number;
  /** Rows finished by an earlier run. */
  skipped: number;
  /** row 1 is the first row after the header. */
  rejected: { row: number; errors: string[] }[];
}

export class CsvImporter {
  private readonly mappings: FieldMapping[];
  private readonly customers: CustomerRepository;
  private readonly checkpoints: CheckpointStore;
  private readonly batchSize: number;

  constructor(mappings: FieldMapping[], customers: CustomerRepository, checkpoints: CheckpointStore, batchSize: number) {
    this.mappings = mappings;
    this.customers = customers;
    this.checkpoints = checkpoints;
    this.batchSize = batchSize;
  }

  /** Use the same importId to resume. Bad rows are reported; good rows still go in. */
  async run(importId: string, chunks: AsyncIterable<string> | Iterable<string>): Promise<ImportReport> {
    const rowsDone = await this.checkpoints.load(importId);
    const report: ImportReport = { imported: 0, skipped: rowsDone, rejected: [] };
    let mapper: RowMapper | null = null;
    let batch: Customer[] = [];
    let row = 0;

    const flush = async () => {
      await this.customers.upsertMany(batch);
      // Saved after the write: a crash in between repeats a batch, which upsert makes harmless
      await this.checkpoints.save(importId, row);
      report.imported += batch.length;
      batch = [];
    };

    for await (const record of parseCsv(chunks)) {
      if (!mapper) {
        mapper = new RowMapper(record, this.mappings);
        continue;
      }
      row++;
      if (row <= rowsDone) continue;
      const result = mapper.map(record);
      if (result.ok) batch.push(result.customer);
      else report.rejected.push({ row, errors: result.errors });
      if (batch.length >= this.batchSize) await flush();
    }
    if (!mapper) throw new Error("The file is empty");
    if (row > rowsDone) await flush();
    return report;
  }
}
