import { check } from "../../shared/check.ts";
import type { AnswerWriter } from "./src/answer/answer-writer.ts";
import { QuestionAnswerer } from "./src/answer/question-answerer.ts";
import { chunkText } from "./src/ingest/chunker.ts";
import { DocumentIndexer } from "./src/ingest/document-indexer.ts";
import { WordHashEmbedder } from "./src/retrieval/embedder.ts";
import { InMemoryVectorStore } from "./src/retrieval/vector-store.ts";

check("chunks keep whole sentences and overlap by one", chunkText("One one. Two two. Three.", 17), ["One one. Two two.", "Two two. Three."]);
check("empty text has no chunks", chunkText("  \n ", 100), []);

const embedder = new WordHashEmbedder();
const store = new InMemoryVectorStore();
const indexer = new DocumentIndexer(embedder, store, 80);
let writerCalls = 0;
/** Stands in for the LLM: answers with the best chunk and cites it. */
const quoteBestChunk: AnswerWriter = {
  async write(_question, chunks) {
    writerCalls++;
    return { text: chunks[0].text, citedChunkIds: [chunks[0].id, "made-up#1"] };
  },
};
const options = { maxChunks: 3, minScore: 0.2 };
const answerer = new QuestionAnswerer(embedder, store, quoteBestChunk, options);

const policy = (text: string, tenantId = "acme") => ({ id: "policy", tenantId, title: "Refund policy", text });
await indexer.index(policy("Refunds take 5 days. Contact support to start one."));
await indexer.index({ id: "office", tenantId: "acme", title: "Office", text: "The office opens at 9. Parking is free." });
await indexer.index(policy("Refunds take 90 days.", "globex"));

check("answers with a source, and drops the invented citation", await answerer.ask("acme", "How many days do refunds take?"), {
  status: "answered",
  text: "Refunds take 5 days. Contact support to start one.",
  sources: [{ chunkId: "policy#1", title: "Refund policy" }],
});

const other = await answerer.ask("globex", "How many days do refunds take?");
check("each tenant sees only its own documents", other.status === "answered" && other.text, "Refunds take 90 days.");

const callsBefore = writerCalls;
check("nothing relevant: says so", await answerer.ask("acme", "Who won the cricket match?"), { status: "not-found" });
check("without paying for an LLM call", writerCalls, callsBefore);

await indexer.index(policy("Refunds take 3 days."));
const updated = await answerer.ask("acme", "How many days do refunds take?");
check("re-indexing replaces the old text", updated.status === "answered" && updated.text, "Refunds take 3 days.");

const uncited: AnswerWriter = { write: async () => ({ text: "Trust me", citedChunkIds: [] }) };
const strict = new QuestionAnswerer(embedder, store, uncited, options);
check("an answer without a source isn't shown", await strict.ask("acme", "refunds days"), { status: "not-found" });
