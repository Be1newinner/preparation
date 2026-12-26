# 72 · CSV Import Pipeline

## The question
A customer sends large CSV files with their own column names, bad rows and mixed date formats. Import what's good, report what's bad, survive a crash, and allow the same file twice.

## Design
A pipeline where each step does one thing:

`chunks → parseCsv → RowMapper → batch → upsert → checkpoint`

- `parseCsv`: a generator, one record at a time, so memory stays flat.
- `customerMapping`: header names + a parser per field. **The seam: a new customer is config.**
- `RowMapper`: returns a customer or **all** the errors in that row.
- `CsvImporter`: batches, saves progress, builds the report.

## Invariants
- Every data row ends up imported, rejected with a reason, or skipped because an earlier run finished it.
- The checkpoint is saved **after** the write. A crash in between repeats a batch, and upsert by `externalId` makes that harmless.

## Trade-offs to say
- Partial success is a product choice: good rows go in, bad ones are reported. Some customers want all or nothing, so ask.
- 03/04/2026 is ambiguous. I chose day first; confirm it with the customer instead of guessing.
- Resuming needs the same file. Store a hash of it with the checkpoint.
- Errors from before a crash aren't in the resumed report. Save them in a table.
- Use a library for real CSV parsing (`csv-parse`), but know why `split(",")` is wrong.

## In Python
Code in `python/`. Run it with `python3 fde/72-csv-import/python/demo.py`.

- **Use the standard `csv` module.** It reads line by line and handles quotes, so there's no parser to write.
- Open the file with `encoding="utf-8-sig"` (removes Excel's BOM) and `newline=""` (keeps line breaks inside quotes).
- `strptime` refuses dates that don't exist, such as 31/02.
- `pandas` loads the whole file and guesses types. Say why you didn't use it.

## Now add X
- **Excel files:** another source of `string[]` records; nothing after it changes.
- **Preview:** run with a repository that writes nothing.

## Say it out loud
"I stream the file and treat each row on its own: clean it, or reject it with every reason. Upsert plus a checkpoint makes it safe to re-run, and per-customer differences live in a mapping, not in code."
