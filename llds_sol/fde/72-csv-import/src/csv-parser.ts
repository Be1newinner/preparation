export class CsvSyntaxError extends Error {}

/**
 * Yields one record at a time from chunks of any size, so memory stays flat.
 * Handles quoted commas, quoted line breaks, "" escapes, CRLF and a BOM.
 */
export async function* parseCsv(chunks: AsyncIterable<string> | Iterable<string>): AsyncGenerator<string[]> {
  let field = "";
  let record: string[] = [];
  let isQuoted = false;
  let sawQuoteInQuoted = false; // either the closing quote or the first half of ""
  let isFirstChar = true;

  const isBlank = () => record.length === 0 && field === "";
  const endRecord = () => {
    const finished = [...record, field];
    record = [];
    field = "";
    return finished;
  };

  for await (const chunk of chunks) {
    for (const char of chunk) {
      if (isFirstChar) {
        isFirstChar = false;
        if (char === "\uFEFF") continue; // Excel writes a BOM
      }
      if (sawQuoteInQuoted) {
        sawQuoteInQuoted = false;
        if (char === '"') {
          field += '"';
          continue;
        }
        isQuoted = false; // it was the closing quote: handle char normally below
      }
      if (isQuoted) {
        if (char === '"') sawQuoteInQuoted = true;
        else field += char;
      } else if (char === '"' && field === "") {
        isQuoted = true;
      } else if (char === ",") {
        record.push(field);
        field = "";
      } else if (char === "\n") {
        if (!isBlank()) yield endRecord();
      } else if (char !== "\r") {
        field += char;
      }
    }
  }
  if (isQuoted && !sawQuoteInQuoted) throw new CsvSyntaxError("The file ends inside a quoted field");
  if (!isBlank()) yield endRecord();
}
