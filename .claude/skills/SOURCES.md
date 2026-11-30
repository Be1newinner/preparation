# Vendored skills

Copied from upstream after reading them; nothing here runs on its own. Symlinked in `.agents/skills/` for cross-agent discovery.

| Skill | Upstream | Commit | Changes |
|---|---|---|---|
| `frontend-design` | github.com/anthropics/skills (`skills/frontend-design`) | e4bb5d9 | none |
| `web-design-guidelines` | github.com/vercel-labs/agent-skills (`skills/web-design-guidelines`) | 5a37a63 | updated to v1.1.0 with bundled `references/command.md` |
| `vercel-composition-patterns` | github.com/vercel-labs/agent-skills (`skills/composition-patterns`) | 5a37a63 | none |
| `vercel-react-best-practices` | github.com/vercel-labs/agent-skills (`skills/react-best-practices`) | 5a37a63 | none |
| `shadcn` | github.com/shadcn-ui/ui (`skills/shadcn`) | 96da9cc | removed the auto-run `npx shadcn@latest info` and its pre-approved npx tools; left out scripts, assets, evals |
| `impeccable` | github.com/pbakaus/impeccable (`.claude/skills/impeccable`) | 7510e23 | SKILL.md + `reference/` only; `scripts/` (engine launcher that downloads a binary) left out, so the skill uses its "Launcher unavailable" path |
| `emil-design-eng` | github.com/emilkowalski/skills (`skills/emil-design-eng`) | 64eb3de | none |
| `find-bugs` | github.com/getsentry/skills (`skills/find-bugs`) | a582c51 | none |
