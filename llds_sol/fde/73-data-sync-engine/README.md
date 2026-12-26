# 73 · Data Sync Engine (CRM to app)

## The question
Keep our contacts in step with the customer's CRM. Pull only what changed, handle deletes, and continue after a crash.

## Design
- `ContactSource`: one adapter per CRM (Salesforce, HubSpot). **The seam.**
- `ContactRepository`: saves a page **and its cursor together**.
- `SyncEngine`: load cursor → fetch page → save → repeat.

## Invariants
- The cursor never gets ahead of the saved data, because both are written in one transaction. A crash can repeat a page, never skip one.
- A contact only moves forward in time: older `updatedAtMs` is ignored. So repeating a page is harmless.

## The traps
| Trap | Answer |
|---|---|
| Crash halfway | progress is saved per page |
| Deleted in the CRM | tombstones; a missing row alone tells you nothing |
| Old update arrives after a delete | keep the tombstone and compare times |
| Two syncs at once | the second joins the first |
| Broken vendor cursor | fail instead of looping forever |

## Trade-offs to say
- Many CRMs have no change log, only "modified since". Overlap the window by a few minutes: rows can share a timestamp or commit late, and repeats are harmless.
- If the CRM doesn't report deletes, run a full comparison every night.
- One-way sync: the CRM wins. Two-way needs a rule per field, so ask who owns each field first.
- The lock is per process. With many workers, use a database advisory lock per source.

## In Python
Code in `python/`. Run it with `python3 fde/73-data-sync-engine/python/demo.py`.

- Two callers share one `asyncio.Task`.
- `asyncio.shield` keeps that task running when one caller is cancelled. Without it, the other caller would fail too.
- A tuple `(source, id)` can be a dict key, so there's no need to join strings.

## Now add X
- **Companies as well as contacts:** make the engine generic over the record type, with a cursor per source and type.
- **Near real time:** webhooks trigger `sync()`; polling stays as the safety net.

## Say it out loud
"I pull changes page by page and save each page together with its cursor, so a crash can only repeat work, never lose it. Repeats and late events are harmless because older versions are ignored."
