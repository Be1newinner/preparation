# 75 · RAG Q&A over Customer Docs

## The question
Customers upload documents and ask questions. Answer from their documents, show the sources, say "not found" instead of guessing, and never leak between customers.

## Design
Two flows that share an `Embedder` and a `VectorStore`:

- **Index:** document → `chunkText` → embed → `replaceDocument`
- **Ask:** question → embed → search in the tenant → drop weak matches → `AnswerWriter` (LLM) → check citations

Three seams: `Embedder`, `VectorStore`, `AnswerWriter`. The demo uses simple stand-ins, so it runs without an API key. **`WordHashEmbedder` matches words, not meaning; a real embedding model replaces it.**

## Invariants
- The tenant filter is a required argument and runs **before** ranking.
- An answer is shown only if it cites a chunk we really retrieved.
- Re-indexing leaves no old chunks behind.

## Trade-offs to say
- **Chunk size:** small finds precisely but loses context; large does the opposite. Start around a few hundred tokens and measure.
- **minScore:** higher says "not found" more often; lower guesses more. Tune it on real questions.
- Vectors miss exact codes such as "ERR-4012". Add keyword search and merge (hybrid), then rerank.
- A valid citation doesn't prove the sentence is right. Measure that with an eval set.
- Documents are untrusted: they can contain instructions for the model.
- In production: Postgres + pgvector with the tenant in the index, and indexing in a background job.

## In Python
Code in `python/`. Run it with `python3 fde/75-rag-over-docs/python/demo.py`.

- **Don't use `hash()` for anything you save.** For text it changes with every run. The demo uses `crc32`.
- `heapq.nlargest` finds the top k without sorting everything.
- `zip(..., strict=True)` raises if the embedder returns the wrong number of vectors.
- `None` means "not found", so a type checker makes the caller handle it.
- For real vectors, use `numpy` or the database.

## Now add X
- **Permissions inside a tenant:** store allowed groups on the chunk and filter in `search`.
- **Follow-up questions:** rewrite "and for EU?" into a full question before the search.

## Say it out loud
"Indexing splits documents into chunks and stores vectors; asking retrieves the closest chunks for that tenant only and lets the model answer from them. If nothing is close enough or nothing is cited, I say not found."
