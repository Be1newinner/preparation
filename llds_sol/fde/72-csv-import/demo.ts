import { check, checkRejects } from "../../shared/check.ts";
import { InMemoryCheckpointStore } from "./src/checkpoint-store.ts";
import { CsvImporter } from "./src/csv-importer.ts";
import { parseCsv } from "./src/csv-parser.ts";
import { customerMapping } from "./src/customer-mapping.ts";
import { InMemoryCustomerRepository } from "./src/customer-repository.ts";

const records = await Array.fromAsync(parseCsv(['\uFEFFa,"b, ', 'c"\r\n"say ""hi""","two\nlines"\n\nlast,']));
check("parser: quotes, commas, line breaks, BOM, split chunks", records, [["a", "b, c"], ['say "hi"', "two\nlines"], ["last", ""]]);
await checkRejects("parser: an unclosed quote is an error", () => Array.fromAsync(parseCsv(['a,"b'])), /quoted field/);

const repository = new InMemoryCustomerRepository();
const checkpoints = new InMemoryCheckpointStore();
const importer = new CsvImporter(customerMapping, repository, checkpoints, 2);
const file = [
  "Signed Up,Cust_ID,E-mail,Notes\n",
  "31/12/2025,c1, Asha@Example.com ,vip\n",
  "31/02/2026,c2,not-an-email,\n",
  "2026-01-05,c3,ravi@example.com,\n",
  "2026-01-06,c4,meera@example.com,\n",
];

const report = await importer.run("import-1", file);
check("good rows go in even when others are bad", report.imported, 3);
check("a bad row lists every problem", report.rejected, [
  { row: 2, errors: ['email: "not-an-email" is not an email', 'signedUpOn: "31/02/2026" is not a date (use DD/MM/YYYY)'] },
]);
check("columns are mapped and values cleaned", repository.customers.get("c1"), { externalId: "c1", email: "asha@example.com", signedUpOn: "2025-12-31" });

await importer.run("import-2", file);
check("importing the same file again adds nothing", repository.customers.size, 3);

let isCrashing = true;
const crashingRepository = new InMemoryCustomerRepository();
const crashing = new CsvImporter(
  customerMapping,
  {
    upsertMany: async (customers) => {
      if (isCrashing && customers.some((c) => c.externalId === "c4")) throw new Error("connection lost");
      await crashingRepository.upsertMany(customers);
    },
  },
  checkpoints,
  2,
);
await checkRejects("a crash stops the import", () => crashing.run("import-3", file), /connection lost/);
isCrashing = false;
const resumed = await crashing.run("import-3", file);
check("the next run resumes after the last saved batch", [resumed.skipped, resumed.imported, crashingRepository.customers.size], [3, 1, 3]);

await checkRejects("missing columns fail before any row", () => importer.run("import-4", ["id,name\n", "1,x\n"]), /email, signedUpOn/);
await checkRejects("an empty file is an error", () => importer.run("import-5", []), /empty/);
