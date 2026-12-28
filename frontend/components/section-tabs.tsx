"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type Tab = { href: string; title: string };

/** Each track keeps only its core work tab, concepts and mistakes log (system design rounds add their guides). */
const sections: Record<string, { prefix: string; tabs: Tab[] }> = {
  DSA: {
    prefix: "/dsa",
    tabs: [
      { href: "/dsa", title: "Problems" },
      { href: "/dsa/concepts", title: "Concepts" },
      { href: "/dsa/learnings", title: "Mistakes" },
    ],
  },
  LLD: {
    prefix: "/lld",
    tabs: [
      { href: "/lld", title: "Problems" },
      { href: "/lld/concepts", title: "Concepts" },
      { href: "/lld/tracker", title: "Sessions" },
      { href: "/lld/learnings", title: "Mistakes" },
    ],
  },
  HLD: {
    prefix: "/hld",
    tabs: [
      { href: "/hld/check", title: "Stories" },
      { href: "/hld/concepts", title: "Concepts" },
      { href: "/hld/guides", title: "Guides" },
      { href: "/hld/boards", title: "Boards" },
      { href: "/hld/learnings", title: "Mistakes" },
    ],
  },
  "Frontend SD": {
    prefix: "/fsd",
    tabs: [
      { href: "/fsd/check", title: "Stories" },
      { href: "/fsd/concepts", title: "Concepts" },
      { href: "/fsd/guides", title: "Guides" },
      { href: "/fsd/boards", title: "Boards" },
      { href: "/fsd/learnings", title: "Mistakes" },
    ],
  },
  Python: { prefix: "/python", tabs: [{ href: "/python/concepts", title: "Concepts" }] },
  "Node.js": { prefix: "/node", tabs: [{ href: "/node/concepts", title: "Concepts" }] },
  Databases: {
    prefix: "/databases",
    tabs: [
      { href: "/databases/fundamentals", title: "Fundamentals" },
      { href: "/databases/sql", title: "SQL" },
      { href: "/databases/postgresql", title: "PostgreSQL" },
      { href: "/databases/mongodb", title: "MongoDB" },
      { href: "/databases/redis", title: "Redis" },
    ],
  },
};

const matches = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** The track a path belongs to, if any. */
export function sectionFor(pathname: string): string | undefined {
  return Object.keys(sections).find((s) => matches(pathname, sections[s].prefix));
}

export function SectionTabs() {
  const pathname = usePathname() ?? "/";
  const section = sectionFor(pathname);
  if (!section) return null;
  const { tabs } = sections[section];
  const active = tabs
    .filter((t) => matches(pathname, t.href))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav aria-label={`${section} pages`} className="-mt-2 mb-6 flex gap-1 overflow-x-auto overflow-y-hidden border-b [scrollbar-width:none]">
      <span className="mr-3 self-center text-sm font-semibold">{section}</span>
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.href === active ? "page" : undefined}
          className={cn(
            "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors duration-150",
            t.href === active
              ? "border-primary font-medium text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground",
          )}
        >
          {t.title}
        </Link>
      ))}
    </nav>
  );
}
