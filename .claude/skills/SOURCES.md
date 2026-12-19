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
| `nextjs-ui-ux` | github.com/shipsar/claude_skills (`web/nextjs/ui-ux/nextjs-ui-ux`) | 5d6fead | none (`scripts/screenshot.mjs` is a local Playwright screenshot helper; read, not run automatically) |
| `react-native-ui-ux` | github.com/shipsar/claude_skills (`react-native/ui-ux/react-native-ui-ux`) | 5d6fead | none |
| `react-native-humanizer-ui-ux` | github.com/shipsar/claude_skills (`react-native/ui-ux/react-native-humanizer-ui-ux`) | 5d6fead | none |
| `frontend-nextjs-bug-analyse` | github.com/shipsar/claude_skills (`web/nextjs/debugging/frontend-nextjs-bug-analyse`) | 5d6fead | none |
| `frontend-expo-bug-analyse` | github.com/shipsar/claude_skills (`react-native/debugging/frontend-expo-bug-analyse`) | 5d6fead | none |
| `react-native-testing` | github.com/shipsar/claude_skills (`react-native/testing/react-native-testing`) | 5d6fead | none |
| `accessibility-audit` | github.com/shipsar/claude_skills (`accessibility/audit/accessibility-audit`) | 5d6fead | none |
