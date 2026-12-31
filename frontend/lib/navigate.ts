/** "Navigate to LC 875", "open HLD boards", "go to Koko Eating Bananas" → a page of this app. */
export type Destination = { say: string; href?: string };
export type ProblemRef = { id: string; lcNumber: number | null; title: string };

const ASK = /^(?:(?:ok|okay|hey|please|now|and|lara|can you|could you|will you|i want (?:you )?to|let's|lets|to)[\s,]+)*(navigate|go to|take me to|bring me to|open|switch to|move to)\b(?: me)?(?: to)?\s+(.+)$/i;

const PAGES: Record<string, string> = {
  today: "/", home: "/", dashboard: "/",
  "practise recall": "/review/practice", "practice recall": "/review/practice", recall: "/review/practice", practice: "/review/practice",
  review: "/review", "review queue": "/review",
  lessons: "/lessons", scheduler: "/scheduler", team: "/team",
  python: "/python/concepts", "python concepts": "/python/concepts",
  node: "/node/concepts", nodejs: "/node/concepts", "node js": "/node/concepts", "node concepts": "/node/concepts",
  databases: "/databases/fundamentals", database: "/databases/fundamentals", sql: "/databases/sql",
  postgresql: "/databases/postgresql", postgres: "/databases/postgresql", mongodb: "/databases/mongodb", mongo: "/databases/mongodb", redis: "/databases/redis",
};
const DESIGN = { "": "check", stories: "check", check: "check", "all stories": "stories", concepts: "concepts", guides: "guides", boards: "boards", mistakes: "learnings", learnings: "learnings", plan: "plan", tracker: "tracker", sessions: "tracker" };
const SECTIONS: [heard: RegExp, prefix: string, name: string, pages: Record<string, string>][] = [
  [/^(?:frontend|front end) (?:system design|sd)\b|^(?:fsd|f s d|system design|sd)\b/, "/fsd", "Frontend SD", DESIGN],
  [/^(?:hld|h l d|high level design)\b/, "/hld", "HLD", DESIGN],
  // Speech recognition also writes LLD as "RLD"
  [/^(?:lld|l l d|rld|low level design)\b/, "/lld", "LLD", { "": "", problems: "", concepts: "concepts", tracker: "tracker", sessions: "tracker", mistakes: "learnings", learnings: "learnings", plan: "plan" }],
  [/^(?:dsa|d s a)\b/, "/dsa", "DSA", { "": "", problems: "", concepts: "concepts", mistakes: "learnings", learnings: "learnings", plan: "plan" }],
];
const LEETCODE = /^(?:lc|l c|elsie|el c|(?:leet|lead|lit|let|late) ?code|problem|question|dsa)(?: (?:number|problem|question))* ?(\d[\d ]{0,5})$/;

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
const join = (prefix: string, page: string) => (page ? `${prefix}/${page}` : prefix);

/**
 * null = not a request to go somewhere: Claude answers it. `problems` is only called when needed.
 * Said with "navigate", a place that doesn't exist gets an answer here instead.
 */
export async function findDestination(asked: string, pathname: string, problems: () => Promise<ProblemRef[]>): Promise<Destination | null> {
  if (asked.length > 120) return null;
  const m = ASK.exec(asked.trim());
  if (!m) return null;
  const sure = /navigate/i.test(m[1]);
  let place = plain(m[2]).replace(/^(?:(?:the|my|our|page|to) )+/, "").replace(/(?: (?:page|section|tab|screen|please|lara|now|for me|in the app|problem))+$/, "");
  const editor = / (?:in )?(?:the )?(?:code )?editor$/.test(place);
  if (editor) place = place.replace(/ (?:in )?(?:the )?(?:code )?editor$/, "");

  if (PAGES[place]) return { href: PAGES[place], say: `Opening ${place}.` };

  const lc = LEETCODE.exec(place);
  if (lc) {
    const number = Number(lc[1].replaceAll(" ", ""));
    const problem = (await problems()).find((p) => p.lcNumber === number);
    if (!problem) return { say: `LeetCode ${number} isn't in your app, so there's no page to open.` };
    return { href: `/dsa/${number}${editor ? "/code_editor" : ""}`, say: `Opening LeetCode ${number}, ${problem.title}.` };
  }

  // "HLD boards", "LLD 3"; a bare "boards" means the section they are in
  const here = SECTIONS.find(([, prefix]) => pathname.startsWith(prefix));
  const named = SECTIONS.find(([heard]) => heard.test(place));
  const section = named ?? here;
  if (section) {
    const [heard, prefix, name, pages] = section;
    const rest = named ? place.replace(heard, "").trim() : place;
    if (rest in pages && (named || rest)) return { href: join(prefix, pages[rest]), say: `Opening ${name}${rest ? ` ${rest}` : ""}.` };
    const number = named && /^(?:(?:problem|story|check|number) )*(\d{1,3})$/.exec(rest)?.[1];
    if (number && prefix === "/lld") return { href: `/lld/${number}${editor ? "/code_editor" : ""}`, say: `Opening LLD ${number}.` };
    if (number && prefix !== "/dsa") return { href: `${prefix}/check/${number}`, say: `Opening ${name} story ${number}.` };
  }

  // A problem by its title
  if (place.length >= 5) {
    const all = (await problems()).map((p) => ({ ...p, name: plain(p.title) }));
    const exact = all.filter((p) => p.name === place);
    const found = exact.length ? exact : all.filter((p) => p.name.includes(place));
    if (found.length === 1) return { href: `/dsa/${found[0].lcNumber ?? found[0].id}${editor ? "/code_editor" : ""}`, say: `Opening ${found[0].title}.` };
    if (found.length > 1 && sure) return { say: `I found ${found.length} problems like that: ${found.slice(0, 3).map((p) => p.title).join(", ")}. Which one?` };
  }
  return sure ? { say: `I couldn't find a page called ${place}.` } : null;
}
