import { fenced } from "@/lib/clipboard";

/**
 * Lets Lara read a tab open in Chrome when the student asks ("look at my LeetCode tab"). The Chrome
 * extension in chrome-extension/ does the reading; its manifest decides which sites are allowed.
 */
export interface TabPage {
  title: string;
  url: string;
  selection: string;
  code: { language: string; text: string }[];
  text: string;
}
type OpenTab = { title: string; url: string };
/** What the extension answers */
export type TabAnswer = { page?: TabPage; /** false = the tab in front may not be read, so this is the one used last */ front?: boolean; error?: "not-open" | "not-allowed" | "unreadable"; tabs: OpenTab[] };
export type TabResult = Omit<TabAnswer, "error"> & { error?: TabAnswer["error"] | "not-connected" };

/** Sites that can be asked for by name, also the ways speech recognition writes them */
const SITES: [host: string, name: string, said: string][] = [
  ["leetcode.com", "LeetCode", "(?:leet|lead|lit|late|lee|leap)[- ]?code"],
  ["neetcode.io", "NeetCode", "(?:neet|neat|need|knit)[- ]?code"],
  ["github.com", "GitHub", "git ?hub"],
  ["developer.mozilla.org", "MDN", "m\\.? ?d\\.? ?n\\.?|mozilla"],
  ["react.dev", "React docs", "react(?:\\.dev| docs?| documentation)"],
];
const ANY_SITE = SITES.map(([, , said]) => said).join("|");
const TAB = new RegExp(`\\b(?:my|this|that|the|open|current|browser|chrome|which|what|${ANY_SITE}) (?:\\w+ ){0,2}tabs?\\b(?! (?:key|character))`, "i");
const MY_SITE = new RegExp(`\\b(?:my|this) (?:${ANY_SITE})\\b|\\b(?:my|this)\\b.* (?:on|in|from|at) (?:${ANY_SITE})(?![\\w-])`, "i");

/** null = the question isn't about a browser tab; `site` null = the tab in front. */
export function tabIntent(question: string): { site: string | null } | null {
  if (question.includes("```") || !(TAB.test(question) || MY_SITE.test(question))) return null;
  return { site: SITES.find(([, , said]) => new RegExp(`(?:^|[^\\w-])(?:${said})(?![\\w-])`, "i").test(question))?.[0] ?? null };
}

const cut = (text: string, max: number) => (text.length > max ? `${text.slice(0, max)}\n… (cut here)` : text);

/** What to add to the question: at most ~17,500 of the 20,000 characters a message holds. */
export function tabNote(site: string | null, { page, front, error, tabs }: TabResult): string {
  const name = SITES.find(([host]) => host === site)?.[1];
  const others = tabs.filter((t) => t.url.split(/[?#]/)[0] !== page?.url);
  const open = others.length ? `\n\n${page ? "Other" : "Open"} tabs you may read:\n${others.slice(0, 5).map((t) => `- ${t.title} (${t.url})`).join("\n")}` : "";
  if (!page) {
    const why =
      error === "not-connected"
        ? "The Lara extension isn't connected. Chrome must be open with it installed (chrome-extension/README.md); after the app starts it can take half a minute."
        : error === "not-open"
          ? `No ${name ?? site} tab is open in Chrome.`
          : error === "not-allowed"
            ? "No tab is open on a site the Lara extension may read."
            : "The tab didn't answer. It may still be loading, or asleep: open it once and ask again.";
    return `(The app couldn't read my browser tab. ${why})${open}`;
  }
  const budget = Math.floor(8000 / Math.max(1, page.code.length));
  return [
    `From my browser tab: ${page.title} (${page.url})${front === false ? "\n(The tab in front isn't on a site you may read, so this is the study tab I used last.)" : ""}`,
    page.selection && `Selected on the page:\n${fenced(page.selection, "text")}`,
    ...page.code.map((c) => `In the code editor:\n${fenced(cut(c.text, budget), /^[\w+#-]*$/.test(c.language) ? c.language : "")}`),
    page.text && `Page text:\n${fenced(cut(page.text, 5500), "text")}`,
  ]
    .filter(Boolean)
    .join("\n\n") + open;
}

export async function readBrowserTab(site: string | null): Promise<TabResult> {
  try {
    const res = await fetch("/api/v1/browser-tabs/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ site }),
    });
    if (res.ok) return (await res.json()).data as TabResult;
  } catch {
    // reported below
  }
  return { error: "not-connected", tabs: [] };
}
