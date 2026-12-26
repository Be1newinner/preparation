from dataclasses import dataclass


@dataclass(frozen=True)
class SourceDocument:
    id: str
    tenant_id: str
    title: str
    text: str


@dataclass(frozen=True)
class Chunk:
    id: str
    document_id: str
    tenant_id: str
    title: str
    text: str


@dataclass(frozen=True)
class ScoredChunk:
    chunk: Chunk
    score: float
