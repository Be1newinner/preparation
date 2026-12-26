from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol

from chunk import Chunk
from embedder import Embedder
from vector_store import VectorStore


@dataclass(frozen=True)
class DraftAnswer:
    text: str
    cited_chunk_ids: frozenset[str]  # the chunks the model says it used


class AnswerWriter(Protocol):
    """The seam for the LLM. The prompt asks it to use only these chunks and to cite them."""

    def write(self, question: str, chunks: Sequence[Chunk]) -> DraftAnswer: ...


@dataclass(frozen=True)
class Source:
    chunk_id: str
    title: str


@dataclass(frozen=True)
class Answer:
    text: str
    sources: list[Source]


class QuestionAnswerer:
    def __init__(
        self,
        embedder: Embedder,
        store: VectorStore,
        writer: AnswerWriter,
        *,
        max_chunks: int,
        min_score: float,  # below this, a chunk isn't about the question; tune it on real questions
    ) -> None:
        self._embedder = embedder
        self._store = store
        self._writer = writer
        self._max_chunks = max_chunks
        self._min_score = min_score

    def ask(self, tenant_id: str, question: str) -> Answer | None:
        """None means "not found": better than a guess."""
        [vector] = self._embedder.embed([question])
        found = self._store.search(tenant_id, vector, self._max_chunks)
        relevant = [f.chunk for f in found if f.score >= self._min_score]
        if not relevant:
            return None  # no LLM call: it could only guess

        draft = self._writer.write(question, relevant)
        # Keep only citations of chunks we really gave it. None left means nothing supports the answer.
        sources = [Source(c.id, c.title) for c in relevant if c.id in draft.cited_chunk_ids]
        return Answer(draft.text, sources) if sources else None
