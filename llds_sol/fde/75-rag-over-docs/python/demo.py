import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parents[3] / "shared"))  # checks.py

from collections.abc import Sequence

from checks import check
from chunk import Chunk, SourceDocument
from chunker import chunk_text
from document_indexer import DocumentIndexer
from embedder import WordHashEmbedder
from question_answerer import Answer, DraftAnswer, QuestionAnswerer, Source
from vector_store import InMemoryVectorStore


class QuoteBestChunk:
    """Stands in for the LLM: answers with the best chunk and cites it, plus one it made up."""

    def __init__(self) -> None:
        self.calls = 0

    def write(self, question: str, chunks: Sequence[Chunk]) -> DraftAnswer:
        self.calls += 1
        return DraftAnswer(chunks[0].text, frozenset({chunks[0].id, "made-up#1"}))


class NeverCites:
    def write(self, question: str, chunks: Sequence[Chunk]) -> DraftAnswer:
        return DraftAnswer("Trust me", frozenset())


def policy(text: str, tenant_id: str = "acme") -> SourceDocument:
    return SourceDocument("policy", tenant_id, "Refund policy", text)


check(
    "chunks keep whole sentences and overlap by one",
    chunk_text("One one. Two two. Three.", 17),
    ["One one. Two two.", "Two two. Three."],
)
check("empty text has no chunks", chunk_text("  \n ", 100), [])

embedder = WordHashEmbedder()
store = InMemoryVectorStore()
indexer = DocumentIndexer(embedder, store, max_chunk_chars=80)
writer = QuoteBestChunk()
answerer = QuestionAnswerer(embedder, store, writer, max_chunks=3, min_score=0.2)
QUESTION = "How many days do refunds take?"

indexer.index(policy("Refunds take 5 days. Contact support to start one."))
indexer.index(SourceDocument("office", "acme", "Office", "The office opens at 9. Parking is free."))
indexer.index(policy("Refunds take 90 days.", tenant_id="globex"))

check(
    "answers with a source, and drops the invented citation",
    answerer.ask("acme", QUESTION),
    Answer("Refunds take 5 days. Contact support to start one.", [Source("policy#1", "Refund policy")]),
)
other = answerer.ask("globex", QUESTION)
check("each tenant sees only its own documents", other and other.text, "Refunds take 90 days.")
check("a tenant without documents gets nothing", answerer.ask("initech", QUESTION), None)

calls_before = writer.calls
check("nothing relevant: says so", answerer.ask("acme", "Who won the cricket match?"), None)
check("without paying for an LLM call", writer.calls, calls_before)

indexer.index(policy("Refunds take 3 days."))
updated = answerer.ask("acme", QUESTION)
check("re-indexing replaces the old text", updated and updated.text, "Refunds take 3 days.")

strict = QuestionAnswerer(embedder, store, NeverCites(), max_chunks=3, min_score=0.2)
check("an answer without a source isn't shown", strict.ask("acme", "refunds days"), None)
