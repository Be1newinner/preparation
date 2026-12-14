import { describe, expect, it } from "vitest";
import { updateDocumentBody } from "@server/features/documents/documents.schema";

const schemaModules = import.meta.glob("../features/*/*.schema.ts", { eager: true }) as Record<
  string,
  Record<string, { safeParse?: (v: unknown) => { success: boolean; data?: unknown } }>
>;

describe("update schemas", () => {
  // Zod 4 fills a field's default even inside .partial(). An update must never invent values for
  // the fields it didn't send, or a PATCH would reset them.
  it("never fill in fields the request didn't send", () => {
    for (const [file, mod] of Object.entries(schemaModules)) {
      for (const [name, schema] of Object.entries(mod)) {
        if (!/^update/.test(name) || typeof schema?.safeParse !== "function") continue;
        const result = schema.safeParse({});
        if (result.success) expect(result.data, `${file} ${name}`).toEqual({});
      }
    }
  });

  it("keeps a lesson update to the fields it sent", () => {
    expect(updateDocumentBody.parse({ lesson: { topic: "Graphs" } })).toEqual({ lesson: { topic: "Graphs" } });
  });
});
