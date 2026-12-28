import { describe, expect, it } from "vitest";
import { conceptParams, saveConceptBody, trackParams } from "@server/features/concepts/concepts.schema";

const chapter = {
  position: 1,
  group: "Foundations",
  title: "Strategy",
  summary: "Swap the algorithm, keep the caller.",
  bodyMd: "## What it is",
  questions: [{ question: "When?", answerMd: "When rules vary." }],
};

describe("concepts schema", () => {
  it("accepts the known tracks only", () => {
    for (const track of ["dsa", "lld", "hld", "fsd", "python", "node", "databases", "sql", "postgresql", "mongodb", "redis"]) expect(trackParams.safeParse({ track }).success).toBe(true);
    expect(trackParams.safeParse({ track: "behavioral" }).success).toBe(false);
  });

  it("only allows slugs that work in a URL", () => {
    expect(conceptParams.safeParse({ track: "lld", slug: "rest-graphql-grpc" }).success).toBe(true);
    for (const slug of ["Strategy", "a--b", "-a", "a/b", ""]) {
      expect(conceptParams.safeParse({ track: "lld", slug }).success).toBe(false);
    }
  });

  it("needs a body and at least one question", () => {
    expect(saveConceptBody.safeParse(chapter).success).toBe(true);
    expect(saveConceptBody.safeParse({ ...chapter, questions: [] }).success).toBe(false);
    expect(saveConceptBody.safeParse({ ...chapter, bodyMd: "  " }).success).toBe(false);
  });
});
