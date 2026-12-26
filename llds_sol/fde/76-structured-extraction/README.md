# 76 · Structured Extraction from Documents

## The question
Turn invoice text into typed JSON using an LLM. The model can return broken JSON, wrong types or invented values, and wrong data must not reach the database.

## Design
- `TextModel`: prompt in, text out. The seam for the LLM.
- `Schema<T>`: checks the **shape** and lists every error with its path.
- `ReviewRule<T>`: checks the **meaning** (do the lines add up? is the number in the document?).
- `Extractor<T>`: ask → parse → validate → repair, then review. Generic, so a new document type is a schema plus rules.

## Three outcomes
| Status | Meaning | Next |
|---|---|---|
| `accepted` | right shape, passes every rule | save it |
| `needs-review` | right shape, suspicious values | a person checks it |
| `failed` | wrong shape after every attempt | handle by hand |

## The key decision
Shape errors go **back to the model**. Meaning errors go **to a person**. If you tell a model "the total is wrong", it may invent a number that adds up, and you've hidden the problem.

## Trade-offs to say
- Don't trust the model's own confidence score. Checks against the source are stronger evidence.
- Many providers can force JSON output that follows a schema. Use it: fewer repairs, but you still need the meaning checks.
- In production use zod for the schema. It's written by hand here so there are no dependencies.
- The total rule is too strict for invoices with tax or discounts: add those fields first.

## In Python
Code in `python/`. Run it with `python3 fde/76-structured-extraction/python/demo.py`.

- The result has real types: a `date`, not text, and frozen dataclasses.
- `True` is an `int` in Python, so check for `bool` in amounts.
- `date.fromisoformat` also accepts `20260105`, so check the pattern first.
- **With a library: `pydantic`.** It replaces `invoice_schema.py`, and its error list already has the paths. Know what it does for you.

## Now add X
- **Receipts:** a `receiptSchema` and `receiptRules`. `Extractor` doesn't change.
- **Scanned PDFs:** an OCR step before it. Compare text loosely, because OCR makes mistakes.

## Say it out loud
"I treat the model's output as untrusted input. Shape errors go back for one repair; values that don't agree with each other or with the document go to a person, because asking the model again could just hide the mistake."
