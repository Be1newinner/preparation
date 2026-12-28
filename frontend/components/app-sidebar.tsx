"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import {
  BookOpen,
  Brain,
  Code,
  Database,
  Hexagon,
  ListChecks,
  Network,
  PanelsTopLeft,
  Sun,
  Terminal,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { sectionFor } from "@/components/section-tabs";

type NavItem = { href: string; title: string; icon: typeof BookOpen };

const main: NavItem[] = [
  { href: "/", title: "Today", icon: Sun },
  { href: "/review/practice", title: "Practise recall", icon: Brain },
  { href: "/dsa", title: "DSA", icon: ListChecks },
  { href: "/lld", title: "LLD", icon: Code },
  { href: "/hld/check", title: "HLD", icon: Network },
  { href: "/fsd/check", title: "Frontend SD", icon: PanelsTopLeft },
  { href: "/python/concepts", title: "Python", icon: Terminal },
  { href: "/node/concepts", title: "Node.js", icon: Hexagon },
  { href: "/databases/fundamentals", title: "Databases", icon: Database },
];

function activeHref(pathname: string): string | undefined {
  const section = sectionFor(pathname);
  if (section) return main.find((i) => sectionFor(i.href) === section)?.href;
  return main
    .map((i) => i.href)
    .filter((href) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)))
    .sort((a, b) => b.length - a.length)[0];
}

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/" />}>
              <div
                aria-hidden="true"
                className="flex aspect-square size-8 items-center justify-center rounded-md border border-sidebar-border bg-card font-heading text-lg leading-none font-semibold text-primary italic shadow-paper"
              >
                P
              </div>
              <div className="grid flex-1 text-left leading-tight">
                <span className="font-heading text-[1.05rem] font-semibold tracking-[-0.01em]">Prep</span>
                <span className="text-xs text-muted-foreground">SDE-2 · Apr 2027</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <Suspense fallback={<NavBody />}>
        <ActiveNavBody />
      </Suspense>
      <SidebarRail />
    </Sidebar>
  );
}

function ActiveNavBody() {
  return <NavBody active={activeHref(usePathname() ?? "/")} />;
}

function NavBody({ active }: { active?: string }) {
  return (
    <SidebarContent>
      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            {main.map((item) => (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton isActive={item.href === active} tooltip={item.title} render={<Link href={item.href} />}>
                  <item.icon aria-hidden="true" />
                  <span className={item.href === active ? "hl" : undefined}>{item.title}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </SidebarContent>
  );
}
