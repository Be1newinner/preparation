import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { MermaidDiagram } from "@/components/mermaid-diagram";

/**
 * Lessons use raw HTML for folded answers (<details><summary>Answer</summary>…</details>).
 * It's rendered, then sanitized: only the default safe tags plus details/summary survive,
 * and code keeps the math classes rehype-katex needs.
 */
const schema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "details", "summary"],
  attributes: {
    ...defaultSchema.attributes,
    details: ["open"],
    code: [["className", /^language-/, "math-inline", "math-display"]],
  },
};

/** The bits of a hast node needed to read its text. */
type HastNode = {
  type: string;
  value?: string;
  tagName?: string;
  properties?: { className?: unknown };
  children?: HastNode[];
};

/** The source of a ```mermaid block (<pre><code class="language-mermaid">), else null. */
function mermaidSource(pre: HastNode | undefined): string | null {
  const code = pre?.children?.find((c) => c.type === "element" && c.tagName === "code");
  const classes = code?.properties?.className;
  if (!code || !Array.isArray(classes) || !classes.includes("language-mermaid")) return null;
  return textOf(code).trim();
}

/** Plain text of a heading, also used to build its id. */
export function textOf(node: HastNode): string {
  if (node.type === "text") return node.value ?? "";
  return node.children?.map(textOf).join("") ?? "";
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

/** "## Title" lines of a markdown document, for a table of contents. */
export function headingsOf(markdown: string, depth = 2): { text: string; id: string }[] {
  const re = new RegExp(`^${"#".repeat(depth)} (.+)$`, "gm");
  return [...markdown.matchAll(re)].map((m) => {
    const text = m[1].replace(/[*_`]/g, "").replace(/\[(.+?)\]\(.+?\)/g, "$1").trim();
    return { text, id: slugify(text) };
  });
}

/**
 * Renders the repo's markdown. Relative links (../dsa/learnings.md, stories/x.md)
 * are resolved against `basePath` and opened inside the dashboard.
 */
export function Markdown({ children, basePath }: { children: string; basePath?: string }) {
  return (
    <div className="markdown prose prose-neutral dark:prose-invert max-w-none prose-headings:scroll-mt-20 prose-table:text-sm prose-blockquote:font-normal prose-blockquote:not-italic">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: true }]]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, schema], rehypeKatex]}
        components={{
          a: ({ href = "", children }) => {
            const internal = toDashboardHref(href, basePath);
            return internal ? (
              <Link href={internal}>{children}</Link>
            ) : (
              <a href={href} target="_blank" rel="noreferrer">
                {children}
              </a>
            );
          },
          pre: ({ node, children, ...rest }) => {
            const mermaid = mermaidSource(node as HastNode | undefined);
            return mermaid ? <MermaidDiagram code={mermaid} /> : <pre {...rest}>{children}</pre>;
          },
          h2: ({ node, children }) => <h2 id={node ? slugify(textOf(node)) : undefined}>{children}</h2>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}

/** Strips absolute localhost URLs (http://localhost:9121/… or http://127.0.0.1:9121/…) to their path. */
function stripLocalhost(href: string): string {
  return href.replace(/^https?:\/\/(?:localhost|127\.0\.0\.1):9121\b/, "");
}

/** Maps a relative repo link to a dashboard route; returns null for external links. */
function toDashboardHref(href: string, basePath?: string): string | null {
  href = stripLocalhost(href);
  if (/^[a-z]+:/i.test(href) || href.startsWith("#")) return href.startsWith("#") ? href : null;
  if (href.startsWith("/")) return href; // already a dashboard route, e.g. /doc/<id>
  if (!basePath) return null;
  const [file, hash] = href.split("#");
  const parts = basePath.split("/").slice(0, -1); // directory of the current file
  for (const seg of file.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg && seg !== ".") parts.push(seg);
  }
  const resolved = parts.join("/");
  // Files whose data moved into the database (and were deleted) open their app page instead
  const moved: Record<string, string> = {
    "interviews/dsa/progress-tracker.md": "/dsa",
    "interviews/dsa/learnings.md": "/dsa/learnings",
    "interviews/plan/review-queue.md": "/review",
    "lld/progress-tracker.md": "/lld/tracker",
    "interviews/system-design/lld/backend-builds.md": "/lld/plan",
    "interviews/system-design/lld/frontend-builds.md": "/lld/plan",
    "interviews/system-design/hld/backend-systems.md": "/hld/plan",
    "interviews/system-design/hld/frontend-system-design.md": "/hld/plan",
    "interviews/system-design/schedule.md": "/lld/plan",
    "interviews/system-design/daily-stories.md": "/library/story",
  };
  if (moved[resolved]) return moved[resolved];
  if (!resolved.endsWith(".md")) return null;
  return `/doc/source/${resolved}${hash ? `#${hash}` : ""}`;
}
