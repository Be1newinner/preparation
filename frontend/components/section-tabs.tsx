"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type Tab = { href: string; title: string };

/** Each track is one sidebar entry; its pages are tabs here. The first tab is where you act. */
const sections: Record<string, Tab[]> = {
  DSA: [
    { href: "/dsa", title: "Problems" },
    { href: "/dsa/learnings", title: "My mistakes" },
    { href: "/dsa/plan", title: "Plan" },
  ],
  LLD: [
    { href: "/lld/tracker", title: "Sessions" },
    { href: "/lld/learnings", title: "My mistakes" },
    { href: "/lld/plan", title: "Plan" },
  ],
  // System design has two rounds, backend (HLD) and frontend: separate sections, same pages
  "Backend SD": [
    { href: "/hld/check", title: "Design check" },
    { href: "/hld/stories", title: "All stories" },
    { href: "/hld/tracker", title: "Sessions" },
    { href: "/hld/learnings", title: "My mistakes" },
    { href: "/hld/plan", title: "Plan" },
  ],
  "Frontend SD": [
    { href: "/fsd/check", title: "Design check" },
    { href: "/fsd/stories", title: "All stories" },
    { href: "/fsd/tracker", title: "Sessions" },
    { href: "/fsd/learnings", title: "My mistakes" },
    { href: "/fsd/plan", title: "Plan" },
  ],
};

const matches = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** The track a path belongs to, if any. */
export function sectionFor(pathname: string): string | undefined {
  return Object.keys(sections).find((s) => sections[s].some((t) => matches(pathname, t.href)));
}

export function SectionTabs() {
  const pathname = usePathname() ?? "/"; // null only on Pages Router pages; this app has only API routes there
  const section = sectionFor(pathname);
  if (!section) return null;
  const tabs = sections[section];
  // The most specific tab wins (/dsa/learnings over /dsa; /dsa/205 stays on Problems)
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
            "-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors",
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
