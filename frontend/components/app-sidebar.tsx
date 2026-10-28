"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import {
  BookOpen,
  Bot,
  Brain,
  Briefcase,
  CalendarDays,
  AlarmClock,
  ChevronRight,
  Code,
  FlaskConical,
  Layers,
  LayoutDashboard,
  ListChecks,
  MessageSquareText,
  Network,
  Newspaper,
  ScrollText,
  Users,
  Waypoints,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";

type NavItem = { href: string; title: string; icon: typeof BookOpen };

/** What I study and track. */
const nav: { label: string; items: NavItem[] }[] = [
  {
    label: "Today",
    items: [
      { href: "/", title: "Overview", icon: LayoutDashboard },
      { href: "/lessons", title: "Daily lessons", icon: CalendarDays },
      { href: "/review", title: "Review queue", icon: Layers },
    ],
  },
  // DSA, LLD and HLD each get the same three pages: Tracker, Learnings, Plan
  {
    label: "DSA",
    items: [
      { href: "/dsa", title: "Tracker", icon: ListChecks },
      { href: "/dsa/learnings", title: "Learnings", icon: Brain },
      { href: "/dsa/plan", title: "Plan", icon: Waypoints },
    ],
  },
  {
    label: "LLD · machine coding",
    items: [
      { href: "/lld/tracker", title: "Tracker", icon: Code },
      { href: "/lld/learnings", title: "Learnings", icon: Brain },
      { href: "/lld/plan", title: "Plan", icon: Waypoints },
    ],
  },
  {
    label: "HLD · system design",
    items: [
      { href: "/hld/tracker", title: "Tracker", icon: Network },
      { href: "/hld/learnings", title: "Learnings", icon: Brain },
      { href: "/hld/plan", title: "Plan", icon: Waypoints },
      { href: "/library/story", title: "Daily stories", icon: Newspaper },
      { href: "/hld/check", title: "HLD check", icon: MessageSquareText },
    ],
  },
  {
    label: "Career",
    items: [
      { href: "/library/plan", title: "12-week plan", icon: CalendarDays },
      { href: "/library/job-search", title: "Job search", icon: Briefcase },
    ],
  },
];

/** How the prep program runs itself: the nightly team's working files, not study material. */
const behindTheScenes: NavItem[] = [
  { href: "/library/team-meeting", title: "Team meetings", icon: Users },
  { href: "/library/team", title: "Team records", icon: Users },
  { href: "/library/program", title: "Program rules", icon: ScrollText },
  { href: "/library/research", title: "Research", icon: FlaskConical },
  { href: "/scheduler", title: "Scheduler", icon: AlarmClock },
];

/** The most specific nav entry that matches the current path. */
function activeHref(pathname: string): string | undefined {
  return [...nav.flatMap((g) => g.items), ...behindTheScenes]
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
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <BookOpen className="size-4" />
              </div>
              <div className="grid flex-1 text-left leading-tight">
                <span className="font-semibold">Prep</span>
                <span className="text-xs text-muted-foreground">SDE-2 · Apr 2027</span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      {/* The path is only known at request time: the shell shows the nav unhighlighted */}
      <Suspense fallback={<NavBody />}>
        <ActiveNavBody />
      </Suspense>
      <SidebarRail />
    </Sidebar>
  );
}

function ActiveNavBody() {
  return <NavBody active={activeHref(usePathname())} />;
}

function NavItems({ items, active }: { items: NavItem[]; active?: string }) {
  return (
    <SidebarMenu>
      {items.map((item) => (
        <SidebarMenuItem key={item.href}>
          <SidebarMenuButton isActive={item.href === active} tooltip={item.title} render={<Link href={item.href} />}>
            <item.icon />
            <span>{item.title}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}

function NavBody({ active }: { active?: string }) {
  const insideBehind = behindTheScenes.some((i) => i.href === active);
  return (
    <>
      <SidebarContent>
        {nav.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <NavItems items={group.items} active={active} />
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        {/* Collapsed unless you're on one of its pages */}
        <Collapsible key={String(insideBehind)} defaultOpen={insideBehind} className="group/behind">
          <SidebarGroup className="p-0">
            <SidebarGroupLabel
              render={<CollapsibleTrigger />}
              className="cursor-pointer gap-2 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <Bot className="size-4" />
              Behind the scenes
              <ChevronRight className="ml-auto size-4 transition-transform group-data-[open]/behind:rotate-90" />
            </SidebarGroupLabel>
            <CollapsibleContent>
              <SidebarGroupContent>
                <NavItems items={behindTheScenes} active={active} />
              </SidebarGroupContent>
            </CollapsibleContent>
          </SidebarGroup>
        </Collapsible>
      </SidebarFooter>
    </>
  );
}
