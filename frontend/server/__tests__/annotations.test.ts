import { beforeEach, describe, expect, it, vi } from "vitest";
import { findAnchorOffset } from "../../lib/text-anchor";

const store = vi.hoisted(() => {
  type Entry = { id: number; annotationId: string; question: string; answer: string; createdAt: Date };
  type Ann = {
    id: string;
    scopeKey: string;
    quote: string;
    prefix: string;
    suffix: string;
    sessionId: string;
    createdAt: Date;
    updatedAt: Date;
  };
  type Session = { id: string; title: string; updatedAt: Date; page: string | null };

  const annotations = new Map<string, Ann>();
  const entries: Entry[] = [];
  const sessions = new Map<string, Session>();
  let entrySeq = 1;
  let annSeq = 1;

  const withEntries = (a: Ann) => ({
    ...a,
    entries: entries.filter((e) => e.annotationId === a.id).sort((x, y) => x.id - y.id),
  });

  return {
    reset: () => {
      annotations.clear();
      entries.length = 0;
      sessions.clear();
      entrySeq = 1;
      annSeq = 1;
    },
    annotations,
    entries,
    sessions,
    prisma: {
      pageAnnotation: {
        findMany: async ({ where }: { where: { scopeKey: string } }) =>
          [...annotations.values()].filter((a) => a.scopeKey === where.scopeKey).map(withEntries),
        findUnique: async ({ where }: { where: { id?: string; sessionId?: string } }) => {
          const found = where.id
            ? annotations.get(where.id)
            : [...annotations.values()].find((a) => a.sessionId === where.sessionId);
          return found ? withEntries(found) : null;
        },
        create: async ({
          data,
        }: {
          data: {
            scopeKey: string;
            quote: string;
            prefix: string;
            suffix: string;
            sessionId: string;
            entries?: { create: { question: string; answer: string } };
          };
        }) => {
          const id = `ann_${annSeq++}`;
          const now = new Date();
          const row: Ann = {
            id,
            scopeKey: data.scopeKey,
            quote: data.quote,
            prefix: data.prefix,
            suffix: data.suffix,
            sessionId: data.sessionId,
            createdAt: now,
            updatedAt: now,
          };
          annotations.set(id, row);
          if (data.entries?.create) {
            entries.push({
              id: entrySeq++,
              annotationId: id,
              question: data.entries.create.question,
              answer: data.entries.create.answer,
              createdAt: now,
            });
          }
          return withEntries(row);
        },
        update: async ({ where, data }: { where: { id: string }; data: { updatedAt: Date } }) => {
          const row = annotations.get(where.id)!;
          row.updatedAt = data.updatedAt;
          return withEntries(row);
        },
        delete: async ({ where }: { where: { id: string } }) => {
          annotations.delete(where.id);
          for (let i = entries.length - 1; i >= 0; i--) {
            if (entries[i]!.annotationId === where.id) entries.splice(i, 1);
          }
        },
      },
      annotationEntry: {
        create: async ({ data }: { data: { annotationId: string; question: string; answer: string } }) => {
          const entry: Entry = { id: entrySeq++, ...data, createdAt: new Date() };
          entries.push(entry);
          return entry;
        },
      },
      chatSession: {
        findMany: async () =>
          [...sessions.values()]
            .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
            .map((s) => ({
              id: s.id,
              title: s.title,
              updatedAt: s.updatedAt,
              annotation: [...annotations.values()].find((a) => a.sessionId === s.id) ?? null,
              messages: s.page ? [{ page: s.page }] : [],
            })),
        deleteMany: async ({ where }: { where: { id: { in: string[] } } }) => {
          for (const id of where.id.in) sessions.delete(id);
        },
      },
    },
  };
});

vi.mock("@server/lib/db", () => ({ prisma: store.prisma }));

const annotationsSvc = await import("@server/features/annotations/annotations.service");
const chatSvc = await import("@server/features/chat/chat.service");

describe("findAnchorOffset", () => {
  it("resolves a unique quote directly", () => {
    const text = "Consistent hashing maps keys onto a ring to avoid rebalancing.";
    const match = findAnchorOffset(text, { quote: "Consistent hashing", prefix: "", suffix: "" });
    expect(match).toEqual([0, "Consistent hashing".length]);
  });

  it("disambiguates repeated words using prefix and suffix", () => {
    const text = "Use a cache here. Later, the cache invalidates on write.";
    const second = text.lastIndexOf("cache");
    const match = findAnchorOffset(text, {
      quote: "cache",
      prefix: "Later, the ",
      suffix: " invalidates on",
    });
    expect(match).toEqual([second, second + "cache".length]);
  });

  it("returns null when the quote is no longer present", () => {
    expect(findAnchorOffset("Hello world", { quote: "missing", prefix: "", suffix: "" })).toBeNull();
  });
});

describe("annotations persistence & pruning protection", () => {
  beforeEach(() => store.reset());

  it("creates an annotation on the first answer and appends follow-up answers", async () => {
    const first = await annotationsSvc.recordAnnotationTurn({
      sessionId: "sess-1",
      question: "Why a ring?",
      answer: "To minimize key movement when nodes join or leave.",
      anchor: { scopeKey: "/doc/doc1", quote: "ring", prefix: "onto a ", suffix: " to avoid" },
    });
    expect(first?.entries).toHaveLength(1);
    expect(first?.entries[0]?.question).toBe("Why a ring?");

    const second = await annotationsSvc.recordAnnotationTurn({
      sessionId: "sess-1",
      annotationId: first!.id,
      question: "What about virtual nodes?",
      answer: "They spread load evenly across physical machines.",
    });
    expect(second?.entries).toHaveLength(2);
    expect(second?.entries.map((e) => e.question)).toEqual(["Why a ring?", "What about virtual nodes?"]);

    await annotationsSvc.deleteAnnotation(first!.id);
    await expect(annotationsSvc.listByScope("/doc/doc1")).resolves.toEqual([]);
  });

  it("never prunes chat sessions linked to saved page highlights", async () => {
    const oldDate = new Date("2020-01-01T00:00:00Z");
    store.sessions.set("annotated-old", { id: "annotated-old", title: "Saved highlight", updatedAt: oldDate, page: "/doc/doc1" });
    store.sessions.set("unannotated-old", { id: "unannotated-old", title: "Old chat", updatedAt: oldDate, page: "/doc/doc1" });
    await annotationsSvc.recordAnnotationTurn({
      sessionId: "annotated-old",
      question: "Why?",
      answer: "Because.",
      anchor: { scopeKey: "/doc/doc1", quote: "test", prefix: "", suffix: "" },
    });

    const kept = await chatSvc.listSessions("/doc/doc1");
    expect(kept.map((s) => s.id)).toEqual(["annotated-old"]);
    expect(store.sessions.has("unannotated-old")).toBe(false);
  });
});
