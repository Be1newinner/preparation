# LLD solutions

Reference solutions at the SDE-2 bar, in TypeScript. The FDE ones are also in Python. **Spoilers:** build your own version first (90 minutes), then compare.

In the app: **LLD → a problem → Solution** opens them in a read-only editor.

## Run
Node 24 or newer, and Python 3.12 or newer for the Python versions. Nothing to install.

```bash
cd llds_sol
node sde2-backend/05-parking-lot/demo.ts   # one solution: prints each check
python3 fde/70-resilient-api-client/python/demo.py   # its Python version
node run-all.ts                            # all of them, both languages
```

## Layout
Folder number = the problem's # in the app.

```
llds_sol/
  shared/            Clock (fake time for tests) and check(), in both languages
  sde2-backend/      NN-name/
  fde/               NN-name/
    README.md        question, design, invariant, trade-offs, "now add X", what to say
    demo.ts          the done-when checks
    src/             one responsibility per file
    python/          FDE only: demo.py and its modules, written the way Python is, not translated line by line
```

## Solutions
| # | SDE-2 backend | The idea to remember |
|---|---|---|
| 01 | [Rate Limiter](sde2-backend/01-rate-limiter/README.md) | one interface, one class per algorithm |
| 02 | [LRU Cache with TTL](sde2-backend/02-lru-cache-ttl/README.md) | map + doubly linked list, always in sync |
| 03 | [Notification Service](sde2-backend/03-notification-service/README.md) | one failing channel never stops the others |
| 05 | [Parking Lot](sde2-backend/05-parking-lot/README.md) | spot choice and pricing are strategies |
| 06 | [Splitwise](sde2-backend/06-splitwise/README.md) | net balances always add up to 0 |
| 08 | [Shopping Cart + Checkout](sde2-backend/08-shopping-cart/README.md) | reserve → charge → confirm or release |
| 23 | [BookMyShow](sde2-backend/23-bookmyshow/README.md) | hold with expiry, check again after payment |
| 24 | [Cab Booking](sde2-backend/24-cab-booking/README.md) | trip state machine, claim the driver in one step |
| 25 | [Digital Wallet](sde2-backend/25-digital-wallet/README.md) | double entry + idempotency key |
| 26 | [Key-Value Store with Transactions](sde2-backend/26-kv-store-transactions/README.md) | a stack of layers with tombstones |

Practise the FDE ones in **Python**; use the TypeScript version to compare.

| # | FDE | The idea to remember |
|---|---|---|
| 70 | [Resilient API Client](fde/70-resilient-api-client/README.md) | is it safe to repeat? |
| 71 | [Webhook Receiver](fde/71-webhook-receiver/README.md) | verify, save, answer; work later |
| 72 | [CSV Import Pipeline](fde/72-csv-import/README.md) | upsert + checkpoint = safe to re-run |
| 73 | [Data Sync Engine](fde/73-data-sync-engine/README.md) | save the page and its cursor together |
| 74 | [LLM Agent Loop](fde/74-llm-agent-loop/README.md) | errors go back to the model, hard limits |
| 75 | [RAG over Customer Docs](fde/75-rag-over-docs/README.md) | filter by tenant, no source = no answer |
| 76 | [Structured Extraction](fde/76-structured-extraction/README.md) | shape errors to the model, meaning errors to a person |
