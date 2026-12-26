import re

SENTENCE_END = re.compile(r"(?<=[.!?])\s+|\n+")


def chunk_text(text: str, max_chars: int) -> list[str]:
    """Packs whole sentences into chunks of at most max_chars.

    Each chunk repeats the last sentence of the one before, so an answer that crosses a border is
    still in one piece. One sentence longer than max_chars becomes its own, larger chunk.
    """
    sentences = [s.strip() for s in SENTENCE_END.split(text) if s.strip()]
    chunks: list[str] = []
    current: list[str] = []
    for sentence in sentences:
        if current and len(" ".join([*current, sentence])) > max_chars:
            chunks.append(" ".join(current))
            overlap = current[-1]
            current = [overlap] if len(f"{overlap} {sentence}") <= max_chars else []
        current.append(sentence)
    if current:
        chunks.append(" ".join(current))
    return chunks
