# 74 · LLM Tool-Calling Agent Loop

## The question
Build an agent: the model may ask for tools, we run them and return the results, until it answers. It must not run forever or crash on a bad tool call.

## Design
- `ModelClient`: one method. **The seam** for any provider, and for a scripted fake in tests.
- `Tool`: description + `parseInput` + `run`.
- `ToolRegistry`: finds, validates, runs. Turns every failure into a result.
- `Agent`: only the loop and its limits.

## Invariants
- Every tool call gets exactly one result with the same id, in the same order. Providers commonly reject a transcript that breaks this.
- The loop always ends: finished, max steps or max tokens. The caller can tell which.

## Two kinds of error
| Error | Who handles it |
|---|---|
| Bad arguments, unknown tool, tool failed | the **model**: it gets the message and can try again |
| LLM is down | the **caller**: retry with backoff (see problem 70) |

## Trade-offs to say
- Tools in one step run at the same time. That's fine for reads; run writes one by one.
- Tool output is untrusted text and can contain instructions (prompt injection). Dangerous tools need permission checks **in code** and human approval, not a line in the prompt.
- The transcript grows every step, and so does the cost. Trim or summarise old results.
- Give each tool a timeout. Here a hanging tool hangs the agent.

## In Python
Code in `python/`. Run it with `python3 fde/74-llm-agent-loop/python/demo.py`.

- `asyncio.gather` runs the tools together and returns the results in the order you asked for them.
- `except Exception` lets cancellation through, so the agent can still be stopped.
- `str(error)` can be empty, for example for `TimeoutError()`. Send the type's name instead.
- One line gives each tool a timeout: `async with asyncio.timeout(seconds)`.

## Now add X
- **Approval before a refund:** `requiresApproval` on `Tool`; the loop returns a `needs-approval` stop reason and resumes from the saved messages.
- **Streaming:** `ModelClient` yields events; the loop stays the same.

## Say it out loud
"It's a loop: ask the model, run the tools it wants, append the results, repeat. What makes it production-ready is validating arguments, sending errors back so the model can recover, and hard limits on steps and tokens."
