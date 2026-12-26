import Link from "next/link";
import { BookOpenText, Shapes } from "lucide-react";
import type { DocumentRow } from "@/lib/api";
import { DocumentView } from "@/components/document-view";
import { WalkthroughView } from "@/components/walkthrough/walkthrough-view";
import { parseWalkthrough } from "@/lib/walkthrough";
import { KIND_LABELS, kindHref } from "@/lib/kinds";
import { cn } from "@/lib/utils";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

export type WalkthroughMode = "read" | "interactive";

/** Read (the guide as text) or Interactive (the graphic, step-through version). Links, so the view is in the URL. */
function ViewSwitch({ docId, mode }: { docId: string; mode: WalkthroughMode }) {
  const tabs = [
    { mode: "read" as const, label: "Read", icon: BookOpenText, href: `/doc/${docId}` },
    { mode: "interactive" as const, label: "Interactive", icon: Shapes, href: `/doc/${docId}?view=interactive` },
  ];
  return (
    <nav aria-label="Guide view" className="mb-8 inline-flex rounded-lg border bg-card p-1 shadow-paper">
      {tabs.map((t) => (
        <Link
          key={t.mode}
          href={t.href}
          scroll={false}
          aria-current={t.mode === mode ? "page" : undefined}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm transition-colors",
            t.mode === mode ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          <t.icon className="size-4" aria-hidden="true" />
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** A 45-minute walkthrough page: the text guide, or the interactive one, behind a switch. */
export function WalkthroughPage({ doc, mode }: { doc: DocumentRow & { content: string }; mode: WalkthroughMode }) {
  if (mode === "read") return <DocumentView doc={doc} toolbar={<ViewSwitch docId={doc.id} mode="read" />} />;

  const walkthrough = parseWalkthrough(doc.content);
  const track = doc.sourcePath?.includes("/fsd/") ? "fsd" : "hld";
  return (
    <div data-annotation-scope={`/doc/${doc.id}`}>
      <Breadcrumb className="mb-4">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href={kindHref(doc.kind)} />}>{KIND_LABELS[doc.kind] ?? doc.kind}</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="max-w-80 truncate">{doc.title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <h1 className="font-heading max-w-[24ch] text-[2.5rem] leading-[1.06] font-medium tracking-[-0.018em] md:text-[2.9rem]">
        {walkthrough.title.replace(/:\s*45-minute walkthrough$/i, "")}
      </h1>
      <p className="mt-2 mb-6 text-muted-foreground">
        {track === "hld" ? "Backend system design" : "Frontend system design"} · a 45-minute interview, one part at a time
      </p>
      <ViewSwitch docId={doc.id} mode="interactive" />
      <WalkthroughView
        docId={doc.id}
        walkthrough={walkthrough}
        content={doc.content}
        track={track}
        basePath={doc.sourcePath ?? undefined}
      />
    </div>
  );
}
