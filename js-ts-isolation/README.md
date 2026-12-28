# JS/TS isolation

Runs the LLD code in `lld/` and `llds_sol/` in a sandbox and shows its output as it is printed. Made for our AI (the dashboard's Ask Claude, and Claude Code), so it can check code by running it.

```bash
node js-ts-isolation/cli.ts lld/01_rate_limit              # demo.ts, index.ts or main.ts
node js-ts-isolation/cli.ts lld/01_rate_limit/index.ts --timeout 30
node js-ts-isolation/cli.ts lld/01_rate_limit --probe 'import { X } from "./src/x.ts"; console.log(new X())'
```

`--probe` runs a snippet instead of the entry file. Its imports start at the project folder, and nothing is written to the project.

The last line says how it ended. Exit code: the code's own, `124` = stopped by a limit, `125` = not run.

## What the code can and can't do

| | |
|---|---|
| Files | Reads its own code folder (`lld/` or `llds_sol/`), system libraries and Node. Nothing else exists, and only `/tmp` is writable (64 MB, gone afterwards) |
| Network | None, not even localhost |
| Environment | Empty: no database URL, tokens or keys |
| Processes | Sees only its own. All end with the run |
| Limits | 10 s (`--timeout`, max 60), 384 MB memory, 2 CPU cores, 64 threads, 200 KB output |

If the sandbox can't start, the code is **not** run.

## How it works

`systemd-run` sets the memory, CPU and thread limits, and `bwrap` (bubblewrap) gives the code its own files, network and processes. So it needs Linux with both: this machine, not Vercel.

- `src/find-target.ts`: which project or file may run
- `src/run-isolated.ts`: the sandbox and its limits; `runIsolated({ target, probe, timeoutMs, onOutput })`
- `cli.ts`: the command

Node removes types without checking them, so a type error doesn't fail a run.

Tests: `pnpm test:isolation` at the repo root.
