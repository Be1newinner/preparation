import heapq
import math
from collections.abc import Sequence
from typing import Protocol

from chunk import Chunk, ScoredChunk
from embedder import Vector


class VectorStore(Protocol):
    def replace_document(self, tenant_id: str, document_id: str, items: Sequence[tuple[Chunk, Vector]]) -> None:
        """Replaces every chunk of the document, so an updated document leaves nothing old behind."""
        ...

    def search(self, tenant_id: str, vector: Vector, limit: int) -> list[ScoredChunk]:
        """Best first. tenant_id is required on purpose: a search can't forget it."""
        ...


class InMemoryVectorStore:
    def __init__(self) -> None:
        # tenant → document → its chunks: a search only ever touches one tenant's data
        self._documents: dict[str, dict[str, list[tuple[Chunk, Vector]]]] = {}

    def replace_document(self, tenant_id: str, document_id: str, items: Sequence[tuple[Chunk, Vector]]) -> None:
        self._documents.setdefault(tenant_id, {})[document_id] = list(items)

    def search(self, tenant_id: str, vector: Vector, limit: int) -> list[ScoredChunk]:
        scored = (
            ScoredChunk(chunk, cosine_similarity(vector, chunk_vector))
            for items in self._documents.get(tenant_id, {}).values()
            for chunk, chunk_vector in items
        )
        return heapq.nlargest(limit, scored, key=lambda s: s.score)


def cosine_similarity(a: Vector, b: Vector) -> float:
    lengths = math.hypot(*a) * math.hypot(*b)
    return math.sumprod(a, b) / lengths if lengths else 0.0
