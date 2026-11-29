"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import {
  AlarmClock,
  BookOpen,
  Brain,
  Briefcase,
  CalendarDays,
  ChevronRight,
  Code,
  FlaskConical,
  History,
  Layers,
  ListChecks,
  MoreHorizontal,
  Network,
  ScrollText,
  Sun,
  Users,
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
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { sectionFor } from "@/components/section-tabs";

type SubItem = { href: string; title: string };
type NavItem = SubItem & { icon: typeof BookOpen; children?: SubItem[] };

/** The daily loop: Today says what to do, the tracks hold their own pages as tabs (section-tabs.tsx). */
const main: NavItem[] = [
  { href: "/", title: "Today", icon: Sun },
  { href: "/review/practice", title: "Practise recall", icon: Brain },
  { href: "/dsa", title: "DSA", icon: ListChecks },
  { href: "/lld/tracker", title: "LLD", icon: Code },
  // One interview type, two rounds: backend (HLD) and frontend. The parent link opens Backend.
  {
    href: "/hld/check",
    title: "System design",
    icon: Network,
    children: [
      { href: "/hld/check", title: "Backend" },
      { href: "/fsd/check", title: "Frontend" },
    ],
  },
];

/** Every link that can be highlighted: a group's children stand in for the group. */
const mainLinks: SubItem[] = main.flatMap((i) => i.children ?? [i]);

/** Rarely needed: reference lists, history, career docs and how the program runs itself. */
const more: NavItem[] = [
  { href: "/review", title: "Recall cards", icon: Layers },
  { href: "/lessons", title: "Past lessons", icon: History },
  { href: "/library/plan", title: "12-week plan", icon: CalendarDays },
  { href: "/library/job-search", title: "Job search", icon: Briefcase },
  { href: "/team", title: "Team", icon: Users },
  { href: "/library/program", title: "Program rules", icon: ScrollText },
  { href: "/library/research", title: "Research", icon: FlaskConical },
  { href: "/scheduler", title: "Scheduler", icon: AlarmClock },
];

/** A track is active on any of its tabs; other entries match their own path. */
function activeHref(pathname: string): string | undefined {
  const section = sectionFor(pathname);
  if (section) return mainLinks.find((i) => sectionFor(i.href) === section)?.href;
  return [...mainLinks, ...more]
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
  return <NavBody active={activeHref(usePathname() ?? "/")} />;
}

function NavItems({ items, active }: { items: NavItem[]; active?: string }) {
  return (
    <SidebarMenu>
      {items.map((item) => (
        <SidebarMenuItem key={item.title}>
          <SidebarMenuButton
            // A group lights up only when the sidebar is collapsed to icons and its children are hidden
            isActive={item.children ? false : item.href === active}
            className={
              item.children?.some((c) => c.href === active)
                ? "group-data-[collapsible=icon]:bg-sidebar-accent group-data-[collapsible=icon]:text-sidebar-accent-foreground"
                : undefined
            }
            tooltip={item.title}
            render={<Link href={item.href} />}
          >
            <item.icon />
            <span>{item.title}</span>
          </SidebarMenuButton>
          {item.children && (
            <SidebarMenuSub>
              {item.children.map((child) => (
                <SidebarMenuSubItem key={child.href}>
                  <SidebarMenuSubButton isActive={child.href === active} render={<Link href={child.href} />}>
                    <span>{child.title}</span>
                  </SidebarMenuSubButton>
                </SidebarMenuSubItem>
              ))}
            </SidebarMenuSub>
          )}
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}

function NavBody({ active }: { active?: string }) {
  const insideMore = more.some((i) => i.href === active);
  return (
    <>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <NavItems items={main} active={active} />
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        {/* Collapsed unless you're on one of its pages */}
        <Collapsible key={String(insideMore)} defaultOpen={insideMore} className="group/more">
          <SidebarGroup className="p-0">
            <SidebarGroupLabel
              render={<CollapsibleTrigger />}
              className="cursor-pointer gap-2 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            >
              <MoreHorizontal className="size-4" />
              More
              <ChevronRight className="ml-auto size-4 transition-transform group-data-[open]/more:rotate-90" />
            </SidebarGroupLabel>
            <CollapsibleContent>
              <SidebarGroupContent>
                <NavItems items={more} active={active} />
              </SidebarGroupContent>
            </CollapsibleContent>
          </SidebarGroup>
        </Collapsible>
      </SidebarFooter>
    </>
  );
}
