# Bug hunt checklist

Use this in **Hunt** mode, when asked to audit an app or a pull request for bugs. A search hit is a lead, not a finding: open the code, confirm the bug is real and reachable, then triage it like any other bug. Report only confirmed findings, each with its catalogue ID, location, evidence and fix.

## Contents

- 1. Map the app
- 2. Search patterns by category
- 3. Checks that need a running app
- 4. Worst-case data
- 5. Before you conclude
- 6. Report format

---

## 1. Map the app

Before searching, write down:

- Next.js, React and key library versions (`package.json`, lockfile). Check them against current security advisories first.
- Router (`app/`, `pages/`, or both), `next.config` settings, the proxy or middleware file and its matcher.
- Every entry point that runs on the server and accepts input: Server Actions (`"use server"`), Route Handlers (`route.ts`), the proxy, `generateMetadata`, pages reading `params` and `searchParams`.
- How auth works and where it's checked.
- Where data is cached (`"use cache"`, `fetch` options, `revalidate`, `unstable_cache`, CDN) and where it is revalidated.
- Client state stores, persisted storage, third-party scripts.

For a pull request, limit the hunt to the changed files plus anything they call or that calls them, and read the diff for removed checks as carefully as for added code.

## 2. Search patterns by category

Run these with `rg` (ripgrep) from the repo root. Adjust paths to the project.

**A. Rendering and hydration**
```bash
rg -n "typeof window|window\.|document\.|localStorage|sessionStorage|navigator\." app components --glob '!*.test.*'
rg -n "Date\.now\(\)|new Date\(\)|Math\.random\(\)|toLocale(String|DateString|TimeString)\(" app components
rg -n '^"use client"|^.use client.' app | head -50     # check how high these sit
rg -n "useSearchParams\(" app components               # needs a Suspense boundary
rg -n "ssr:\s*false" app components
rg -n "\{[^}]*\.length\s*&&" app components            # renders 0
rg -n "key=\{(index|i|idx)\}" app components
```

**B. Data, caching and routing**
```bash
rg -n "fetch\(['\"\`]/" app lib                        # relative fetch on the server
rg -n "cache:\s*['\"]no-store|force-dynamic|revalidate\s*=" app
rg -n "revalidate(Path|Tag)\(|updateTag\(|cacheTag\(" app lib
rg -n "from ['\"]next/router['\"]" app components
rg -n "params\.[a-zA-Z]+|searchParams\.[a-zA-Z]+" app  # missing await (15+)
rg -n "window\.location\.(href|assign)" app components
ls app/**/@*/ 2>/dev/null                              # parallel route slots need default.tsx
```

**C. State, effects and forms**
```bash
rg -n "eslint-disable.*exhaustive-deps" app components
rg -n "useEffect\(\s*\(\)\s*=>\s*\{[^}]*fetch\(" app components
rg -n "addEventListener|setInterval|setTimeout|new (Resize|Intersection|Mutation)Observer|subscribe\(" app components hooks
rg -n "useState\(props\.|useState\([a-z]+Prop" app components
rg -n "\.push\(|\.splice\(|\.sort\(\)|\.reverse\(\)" app components hooks   # mutation of state?
rg -n "<button(?![^>]*type=)" -P app components
rg -n "JSON\.parse\(" app components lib
rg -n "^(let|var) [a-zA-Z]+\s*(=|;)" app lib           # module state on the server
```

**D. UI and content**
```bash
rg -n "100vw|h-screen|100vh" app components styles
rg -n "(bg|text|border)-\\$\{|className=\{\`[^\`]*\\$\{" app components   # dynamic Tailwind classes
rg -n "<img |<div[^>]*onClick" app components
rg -n "outline-none|outline:\s*none" app components styles
rg -n "new Date\(['\"][0-9]{4}-[0-9]{2}-[0-9]{2}['\"]\)" app components lib
rg -n "\b(ml|mr|pl|pr|left|right)-" app components | head   # RTL candidates
rg -n "export const metadata|generateMetadata" app
```

**E. Performance**
```bash
rg -n "from ['\"](moment|lodash|@mui/icons-material|react-icons)['\"]" app components
rg -n "loading=['\"]lazy" app components                 # never on the hero image
rg -n "<Image(?![^>]*sizes)[^>]*fill" -P app components
rg -n "<Script|next/script" app components
```

**F. Security**
```bash
rg -n "dangerouslySetInnerHTML|innerHTML|insertAdjacentHTML|eval\(|new Function\(" app components lib
rg -n "NEXT_PUBLIC_[A-Z_]*(SECRET|KEY|TOKEN|PASSWORD)" .
rg -n "\"use server\"|'use server'" app lib -l           # check auth inside each action
rg -n "redirect\((searchParams|params|req|request)" app
rg -n "hostname:\s*['\"]\*\*['\"]" next.config.*
rg -n "localStorage\.setItem\(['\"](token|jwt|auth)" app components lib
rg -n "addEventListener\(['\"]message['\"]" app components
```

**G. Build and deploy**
```bash
rg -n "ignoreBuildErrors|ignoreDuringBuilds" next.config.*
rg -n "runtime\s*=\s*['\"]edge['\"]" app
rg -n "process\.env\[" app components lib               # dynamic env access
rg -n "output:\s*['\"](standalone|export)['\"]" next.config.*
npm ls react react-dom 2>/dev/null | head               # duplicate React
```

## 3. Checks that need a running app

Run against a production build (`next build && next start`) where you can:

- Console clean on every main route, in dev and production.
- `curl` each main route: status codes (including a missing page), `<title>`, description, canonical, Open Graph tags, robots, security headers.
- Keyboard-only pass through the main flows; visible focus everywhere.
- Lighthouse on the home page and one heavy page, mobile profile.
- Throttled network and CPU through a form submit and a search.
- Resize from 320px wide to desktop; check horizontal scroll.
- Dark mode reload (flash) and reduced motion.
- Log in, log out, open a protected URL logged out, open another user's object ID.
- Open the app, deploy a new build, then navigate and submit a form from the old tab (version skew), where a deploy target is available.

## 4. Worst-case data

Feed these through every list, form and detail page you touch:

- Empty: no items, empty strings, `null` optional fields, missing images.
- One item, and exactly the page size, and one more than the page size.
- Thousands of items.
- Very long words, names, URLs and emails without spaces.
- Emoji, combining characters, Chinese, Thai, Arabic and Hebrew.
- Zero, negative, very large and decimal numbers; money in different currencies.
- Dates at midnight, at month and year boundaries, around daylight-saving changes, and in a far-off time zone.
- Slow and failing API responses.

## 5. Before you conclude

Write this down before reporting, so gaps are visible:

- Files and routes actually read.
- Categories A–G checked, and which were skipped and why.
- What couldn't be verified (no running app, no credentials, no production access, no real device).
- For each finding: did you confirm it in code, reproduce it, or only suspect it? Say which.

Don't report "no bugs found" for a category you didn't check.

## 6. Report format

```markdown
## Bug hunt: <scope>

Checked: <routes/files>, categories A–G (skipped: <x, because y>)
Couldn't verify: <list>

### Critical
1. **<ID> <short title>** — `path/to/file.tsx:42`
   Evidence: <what you saw>. Impact: <who is affected and how>.
   Fix: <the change>.

### High
...

### Medium / Low
...

### Leads not confirmed
- <pattern hit you couldn't confirm, and what would confirm it>
```

Order by severity, then by how many users are affected. Offer to fix; don't change code in Hunt mode unless asked.
