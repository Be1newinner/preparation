# Vendored UI/UX skills (added 2026-10-28)

Copied from upstream after reading them; nothing here runs on its own.

| Skill | Upstream | Commit | Changes |
|---|---|---|---|
| `impeccable` | github.com/pbakaus/impeccable (`.claude/skills/impeccable`) | 7510e23 | SKILL.md + `reference/` only; `scripts/` (engine launcher that downloads a binary) left out, so the skill uses its "Launcher unavailable" path |
| `web-design-guidelines` | github.com/vercel-labs/agent-skills (`skills/web-design-guidelines`) | 1a2c79d | rules pinned in `guidelines.md` instead of fetched each run |
| `frontend-design` | github.com/anthropics/skills (`skills/frontend-design`) | dbd4588 | none |
| `shadcn` | github.com/shadcn-ui/ui (`skills/shadcn`) | 96da9cc | removed the auto-run `npx shadcn@latest info` and its pre-approved npx tools; left out scripts, assets, evals |
