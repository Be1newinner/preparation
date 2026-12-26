from chunk import Chunk, SourceDocument
from chunker import chunk_text
from embedder import Embedder
from vector_store import VectorStore


class DocumentIndexer:
    def __init__(self, embedder: Embedder, store: VectorStore, max_chunk_chars: int) -> None:
        self._embedder = embedder
        self._store = store
        self._max_chunk_chars = max_chunk_chars

    def index(self, document: SourceDocument) -> int:
        """Returns the number of chunks."""
        chunks = [
            Chunk(f"{document.id}#{i}", document.id, document.tenant_id, document.title, text)
            for i, text in enumerate(chunk_text(document.text, self._max_chunk_chars), start=1)
        ]
        # The title goes into the vector too: it often holds the word people search for
        vectors = self._embedder.embed([f"{c.title}\n{c.text}" for c in chunks])
        # strict: raises if the embedder returns a different number of vectors
        self._store.replace_document(document.tenant_id, document.id, list(zip(chunks, vectors, strict=True)))
        return len(chunks)
