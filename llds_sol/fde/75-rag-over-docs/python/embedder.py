import re
from collections.abc import Sequence
from typing import Protocol
from zlib import crc32

Vector = list[float]

STOP_WORDS = frozenset("a an and are at can do does for how i in is it of on or the to we what when you your".split())


class Embedder(Protocol):
    """The seam for an embedding model. Documents and questions must use the same one."""

    def embed(self, texts: Sequence[str]) -> list[Vector]: ...


class WordHashEmbedder:
    """For the demo only: counts words, hashed into a fixed number of slots.

    It matches shared words, not meaning. Use a real embedding model in production.
    """

    def __init__(self, dimensions: int = 2048) -> None:
        self._dimensions = dimensions

    def embed(self, texts: Sequence[str]) -> list[Vector]:
        return [self._embed_one(text) for text in texts]

    def _embed_one(self, text: str) -> Vector:
        vector = [0.0] * self._dimensions
        for word in re.findall(r"[a-z0-9]+", text.lower()):
            if word not in STOP_WORDS:
                # Not hash(): for text it changes with every run, so saved vectors would stop matching
                vector[crc32(word.encode()) % self._dimensions] += 1
        return vector
