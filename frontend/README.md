# Prep app (dashboard + API)

One Next.js app. The dashboard is the App Router (`app/`); the prep API is the Express app in
`server/`, served by Next from three Pages API routes:

| Path | What |
|---|---|
| `/api/v1/*` | the prep API (`pages/api/v1/[...path].ts` → `server/app.ts`) |
| `/api/health` | health check + database status |
| `/api/docs/` | Swagger UI (off when `NODE_ENV=production` unless `API_DOCS_ENABLED=true`) |

Data lives in the hosted Postgres (`DATABASE_URL`); nothing is stored on the machine.

## Local

```bash
pnpm dev          # from the repo root: applies migrations, then http://localhost:9121 (127.0.0.1 only)
pnpm --dir frontend test
pnpm --dir frontend check     # prisma generate + tsc
```

`frontend/.env` holds `DATABASE_URL` (see `.env.example`). Locally everything works: Ask Claude
(the Claude CLI working in the repo), the scheduler page (systemd timers), document sync from
the repo, and the graders through either the CLI or the API key.

## Claude: CLI or API key

The header's Claude menu picks how the graders (HLD/SD check, recall practice, own-HLD review)
reach Claude:

- **Claude CLI** (local default): the CLI login on this machine (subscription). The menu also
  picks which login (Main / GSB / TSD).
- **API key**: the Anthropic API with `ANTHROPIC_API_KEY` (billed per token; model
  `ANTHROPIC_MODEL`, default `claude-opus-5-5`). The header button turns amber and says
  **API key** whenever this is in use.

On Vercel there is no CLI, so the graders always use the API key. **Ask Claude** (the chat panel)
always needs the CLI, so it is hidden on Vercel.

## Deploy to Vercel

1. Import the repo in Vercel with **Root Directory = `frontend`** (framework: Next.js). The build
   runs `prisma generate && next build`. Migrations are not run on deploy: run
   `pnpm --dir frontend db:deploy` locally when the schema changes.
2. Environment variables:
   - `DATABASE_URL`: the same hosted Postgres.
   - `PREP_TOKEN`: **required**. A long random secret. It locks the whole app (`proxy.ts`): the
     browser asks for a password (any user name, the token as the password); scripts send
     `Authorization: Bearer <token>`. If it is missing on Vercel, every request gets a 503
     until it is set: the app fails closed, never open.
   - `ANTHROPIC_API_KEY` for the graders, and optionally `ANTHROPIC_MODEL`.
3. Scripts can talk to the hosted app with
   `PREP_API_URL=https://<app>.vercel.app/api/v1 PREP_API_TOKEN=<token> scripts/prep-api/get.sh /dsa/stats`.
   The nightly lesson job (`scripts/daily-lesson/run.sh`) stays local: it needs the repo and the CLI.

Not available on Vercel (they need this machine): Ask Claude, the scheduler page's timer status,
and `POST /api/v1/documents/sync` (syncs nothing there).
