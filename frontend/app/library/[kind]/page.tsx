import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { api, type DocumentRow } from "@/lib/api";
import { PageHeader, PageSkeleton, StatusBadge } from "@/components/dashboard";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

/** A table of one kind of document, with that kind's own columns. */
export default function LibraryPage({ params }: PageProps<"/library/[kind]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Library params={params} />
    </Suspense>
  );
}

type Column = { head: string; cell: (d: DocumentRow) => React.ReactNode; className?: string };

const titleCell = (d: DocumentRow) => (
  <Link href={`/doc/${d.id}`} className="font-medium hover:underline">
    {d.title}
  </Link>
);
const dateCell = (d: DocumentRow) => <span className="whitespace-nowrap tabular-nums">{d.date ?? "—"}</span>;

const columnsByKind: Record<string, Column[]> = {
  story: [
    { head: "#", cell: (d) => d.story?.number ?? "—", className: "tabular-nums text-muted-foreground" },
    { head: "Date", cell: dateCell },
    { head: "Story", cell: titleCell, className: "max-w-72 whitespace-normal" },
    { head: "Category", cell: (d) => d.story?.category ?? "—", className: "max-w-56 whitespace-normal text-muted-foreground" },
    {
      head: "Status",
      cell: (d) =>
        d.story?.status === "passed" ? (
          <StatusBadge tone="success">✅ passed</StatusBadge>
        ) : d.story?.status === "written" ? (
          <StatusBadge tone="warning">✍️ written · check pending</StatusBadge>
        ) : (
          <StatusBadge tone="warning">⏳ skipped</StatusBadge>
        ),
    },
    { head: "Shown", cell: (d) => `${d.story?.shownCount ?? 0}×`, className: "text-right tabular-nums" },
  ],
  "team-meeting": [
    { head: "Date", cell: dateCell },
    { head: "Meeting", cell: titleCell },
    { head: "Present", cell: (d) => d.teamMeeting?.present || "—", className: "text-muted-foreground" },
  ],
};

const defaultColumns: Column[] = [
  { head: "Title", cell: titleCell, className: "whitespace-normal" },
  { head: "Date", cell: dateCell },
  {
    head: "Updated",
    cell: (d) => <span className="tabular-nums text-muted-foreground">{d.updatedAt.slice(0, 10)}</span>,
  },
];

async function Library({ params }: { params: PageProps<"/library/[kind]">["params"] }) {
  const { kind } = await params;
  const meta = (await api.kinds()).find((k) => k.kind === kind);
  if (!meta) notFound(); // before listing: the API rejects unknown kinds with a 400
  const docs = await api.documents(kind);
  // Stories read best in log order
  const rows = kind === "story" ? [...docs].sort((a, b) => (a.story?.number ?? 0) - (b.story?.number ?? 0)) : docs;
  const columns = columnsByKind[kind] ?? defaultColumns;

  return (
    <>
      <PageHeader title={meta.label} description={`${docs.length} documents`} />
      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((c) => (
                  <TableHead key={c.head} className={c.className?.includes("text-right") ? "text-right" : undefined}>
                    {c.head}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((d) => (
                <TableRow key={d.id}>
                  {columns.map((c) => (
                    <TableCell key={c.head} className={c.className}>
                      {c.cell(d)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
