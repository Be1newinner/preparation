import Link from "next/link";
import { api, type DesignKind, type DesignProblem, type DesignSession, type DocumentRow } from "@/lib/api";
import { Markdown } from "@/components/markdown";
import { TimeCells, TimeHeads } from "@/components/time-cells";
import { PageHeader, StatusBadge, type Tone } from "@/components/dashboard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

/** LLD, HLD and frontend SD share Tracker, Learnings, and Plan views. */

export const TRACK = {
  lld: {
    name: "LLD / machine coding",
    unit: "build",
    units: "builds",
    rep: "90-minute working-code reps",
    guideKind: "lld",
  },
  hld: {
    name: "HLD / backend system design",
    unit: "system",
    units: "systems",
    rep: "45-minute backend designs",
    guideKind: "system-design",
  },
  fsd: {
    name: "Frontend system design",
    unit: "system",
    units: "systems",
    rep: "45-minute frontend designs (RADIO)",
    guideKind: "system-design",
  },
} as const;

const SHORT: Record<DesignKind, string> = { lld: "LLD", hld: "HLD", fsd: "frontend SD" };

export const STATUS: Record<DesignProblem["status"], { tone: Tone; label: string }> = {
  todo: { tone: "neutral", label: "To do" },
  "in-progress": { tone: "warning", label: "In progress" },
  practised: { tone: "success", label: "Practised" },
  "interview-ready": { tone: "success", label: "Interview-ready" },
};

export const VERDICT: Record<DesignSession["verdict"], { tone: Tone; label: string }> = {
  "interview-ready": { tone: "success", label: "Interview-ready" },
  "works-but": { tone: "warning", label: "Works, but…" },
  wrong: { tone: "danger", label: "Incomplete" },
  pending: { tone: "neutral", label: "Pending" },
  skipped: { tone: "neutral", label: "Not attempted" },
};

function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{children}</p>;
}

function section(md: string, level: 2 | 3, startsWith: string): string | null {
  const lines = md.split("\n");
  const hashes = "#".repeat(level);
  const start = lines.findIndex((l) => l.startsWith(`${hashes} ${startsWith}`));
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => i > start && /^#{1,3} /.test(l) && l.match(/^#+/)![0].length <= level);
  return lines.slice(start + 1, end < 0 ? undefined : end).join("\n").trim();
}

function briefFromReadme(readme: string, task: string) {
  const question = section(readme, 2, "The question")
    ?.split("\n")
    .filter((l) => !/^- Source:/.test(l))
    .join("\n");
  const moduleNo = task.match(/Module (\d+)/i)?.[1];
  const records = section(readme, 2, "Module records") ?? "";
  const moduleRecord = (moduleNo && section(records, 3, `Module ${moduleNo}:`)) || null;
  const asked = moduleRecord?.match(/^- \*\*What was asked:\*\*\s*(.+)$/m)?.[1] ?? null;
  const [want, doneWhen] = asked ? asked.split(/\s*Done when\s*/i) : [null, null];
  return { question: question || null, want: want?.trim() || null, doneWhen: doneWhen?.trim() || null };
}

async function TaskBrief({ session, problem }: { session: DesignSession; problem: DesignProblem | undefined }) {
  const readmePath = session.projectPath ? `${session.projectPath}/README.md` : null;
  const readme = readmePath ? await api.bySource(readmePath).catch(() => null) : null;
  const b = readme ? briefFromReadme(readme.content, session.task) : { question: null, want: null, doneWhen: null };
  const title = session.project ?? problem?.name ?? session.problem?.name ?? "Current module";

  return (
    <Card id="task" className="scroll-mt-20 border-primary/40">
      <CardHeader>
        <CardDescription className="tabular-nums">
          Current task · session #{session.number} · {session.date}
          {session.mode ? ` · ${session.mode}` : ""}
        </CardDescription>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        {b.question ? (
          <div>
            <div className="mb-1 text-xs font-medium text-muted-foreground">Question</div>
            <Markdown>{b.question}</Markdown>
          </div>
        ) : (
          problem && (
            <div>
              <div className="mb-1 text-xs font-medium text-muted-foreground">Build</div>
              <p>
                {problem.name}: {problem.testing}
              </p>
              {problem.notes && <p className="text-muted-foreground">{problem.notes}</p>}
            </div>
          )
        )}
        {b.want && (
          <div>
            <div className="mb-1 text-xs font-medium text-muted-foreground">Module asks for</div>
            <Markdown>{b.want}</Markdown>
          </div>
        )}
        {b.doneWhen && (
          <div className="rounded-lg bg-muted/50 p-3">
            <div className="mb-1 text-xs font-medium text-muted-foreground">Done when</div>
            <Markdown>{b.doneWhen.replace(/^:\s*/, "")}</Markdown>
          </div>
        )}
        <div>
          <div className="mb-1 text-xs font-medium text-muted-foreground">Today&apos;s step</div>
          <Markdown>{session.task}</Markdown>
        </div>
        {readme && (
          <Link href={`/doc/source/${readmePath}`} className="text-sm underline">
            Full project README
          </Link>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Tracker ──────────────────────────────────────────────────────────────────

export async function DesignTracker({ kind }: { kind: DesignKind }) {
  const t = TRACK[kind];
  const [stats, sessions, problems] = await Promise.all([
    api.designStats(kind),
    api.designSessions(kind),
    api.designProblems(kind),
  ]);
  const attempted = sessions.filter((s) => s.verdict !== "pending" && s.verdict !== "skipped").length;
  const started = stats.problems - (stats.byStatus.todo ?? 0);
  const open =
    stats.latestSession && (stats.latestSession.verdict === "pending" || stats.latestSession.verdict === "skipped")
      ? stats.latestSession
      : null;

  return (
    <>
      <PageHeader
        title="Sessions"
        description={
          <span className="tabular-nums">
            {t.rep} · {started}/{stats.problems} {t.units} started · {attempted}/{stats.sessions} sessions ·{" "}
            {stats.avgScore === null ? "no scores yet" : `avg ${stats.avgScore.toFixed(1)}/5`}
          </span>
        }
      />
      <div className="flex flex-col gap-6">
        {open && <TaskBrief session={open} problem={problems.find((p) => p.number === open.problem?.number)} />}

        <Card>
          <CardHeader>
            <CardTitle>Session log ({sessions.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {sessions.length === 0 ? (
              <EmptyState>
                No {SHORT[kind]} sessions yet. They start when the plan schedules the first {t.unit}.
              </EmptyState>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">#</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>{kind === "lld" ? "Project · module" : "System · question"}</TableHead>
                    <TableHead>Verdict</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead className="text-right">Score</TableHead>
                    <TableHead>Main issue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sessions.map((s) => (
                    <TableRow key={s.number} className="align-top">
                      <TableCell className="tabular-nums text-muted-foreground">{s.number}</TableCell>
                      <TableCell className="whitespace-nowrap tabular-nums">
                        {s.date}
                        {s.mode && <div className="text-xs text-muted-foreground">{s.mode}</div>}
                      </TableCell>
                      <TableCell className="max-w-96 min-w-64 whitespace-normal">
                        <div className="font-medium">
                          {s.projectPath ? (
                            <Link href={`/doc/source/${s.projectPath}/README.md`} className="hover:underline">
                              {s.project ?? s.problem?.name}
                            </Link>
                          ) : (
                            (s.project ?? s.problem?.name)
                          )}
                        </div>
                        <div className="text-sm text-muted-foreground [&_.markdown]:text-sm">
                          <Markdown>{s.task}</Markdown>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        <StatusBadge tone={VERDICT[s.verdict].tone}>{VERDICT[s.verdict].label}</StatusBadge>
                        {s.verdictNote && s.verdict !== "pending" && (
                          <div className="mt-1 max-w-48 text-xs text-muted-foreground">
                            {s.verdictNote.replace(/^(Wrong \/ incomplete|not attempted|Interview-ready)\s*/i, "")}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{s.timeSpent ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {s.reviewScore ?? s.selfScore ?? "—"}
                      </TableCell>
                      <TableCell className="max-w-80 min-w-48 whitespace-normal text-sm">
                        {s.mainIssue ? <Markdown>{s.mainIssue}</Markdown> : <span className="text-muted-foreground">—</span>}
                        {s.learningRef && (
                          <Link href={`/${kind}/learnings`} className="text-xs text-muted-foreground hover:underline">
                            learnings {s.learningRef}
                          </Link>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

// ─── Learnings ────────────────────────────────────────────────────────────────

export async function DesignLearnings({ kind }: { kind: DesignKind }) {
  const learnings = await api.designLearnings(kind);
  return (
    <>
      <PageHeader
        title="Mistakes"
        description="Recurring mistakes and the rule that prevents each one."
      />
      {learnings.length === 0 ? (
        <EmptyState>
          No {SHORT[kind]} learnings yet.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-4">
          {learnings.map((l) => (
            <Card key={l.number}>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  <span className="tabular-nums text-muted-foreground">§{l.number}</span>
                  {l.repeatCount > 1 && <StatusBadge tone="warning">Repeated {l.repeatCount}×</StatusBadge>}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-[1fr_1fr]">
                <div>
                  <div className="mb-1 text-xs font-medium text-muted-foreground">Mistake</div>
                  <Markdown>{l.mistake}</Markdown>
                  <div className="mt-2 text-xs text-muted-foreground">
                    Seen in: <Markdown>{l.seenIn}</Markdown>
                  </div>
                </div>
                <div className="rounded-lg bg-muted/50 p-3">
                  <div className="mb-1 text-xs font-medium text-muted-foreground">Rule</div>
                  <Markdown>{l.rule}</Markdown>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

// ─── Plan ─────────────────────────────────────────────────────────────────────

export async function DesignPlan({ kind }: { kind: DesignKind }) {
  const t = TRACK[kind];
  const [problems, lessons, guides] = await Promise.all([api.designProblems(kind), api.lessons(), guidesFor(kind)]);
  const guideFor = new Map(guides.flatMap((g) => (g.planNumber ? [[g.planNumber, g] as const] : [])));
  const currentWeek = lessons.find((l) => l.week)?.week ?? null;
  const weeks = [...new Set(problems.map((p) => p.plannedWeek))].sort((a, b) => (a ?? 99) - (b ?? 99));

  return (
    <>
      <PageHeader
        title="Plan"
        description={`${problems.length} ${t.units}. ${t.rep}.`}
      />
      <div className="flex flex-col gap-6">
        {weeks.map((week) => {
          const items = problems.filter((p) => p.plannedWeek === week);
          const isCurrent = week !== null && week === currentWeek;
          return (
            <Card key={week ?? "later"} className={isCurrent ? "border-primary/40" : undefined}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {week === null ? "Extra practice" : `Week ${week}`}
                  {isCurrent && <StatusBadge tone="success">This week</StatusBadge>}
                  {week !== null && currentWeek !== null && week < currentWeek && (
                    <StatusBadge tone="warning">Earlier</StatusBadge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">#</TableHead>
                      <TableHead>{t.unit === "build" ? "Build" : "System"}</TableHead>
                      <TableHead>What it tests</TableHead>
                      <TableHead>{kind === "lld" ? "Track" : "Tier"}</TableHead>
                      <TableHead>Status</TableHead>
                      <TimeHeads />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((p) => (
                      <TableRow key={p.number} className="align-top">
                        <TableCell className="tabular-nums text-muted-foreground">{p.number}</TableCell>
                        <TableCell className="min-w-48 whitespace-normal">
                          <div className="font-medium">{p.name}</div>
                          {p.notes && <div className="text-xs text-muted-foreground">{p.notes.replace(/^Scope: /, "")}</div>}
                          {p.askedAt && <div className="text-xs text-muted-foreground">Asked: {p.askedAt}</div>}
                          {guideFor.has(p.number) && (
                            <Link href={`/doc/${guideFor.get(p.number)!.id}`} className="text-xs text-primary hover:underline">
                              Guide: {guideFor.get(p.number)!.title}
                            </Link>
                          )}
                        </TableCell>
                        <TableCell className="max-w-96 whitespace-normal text-sm">{p.testing}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          {kind === "lld" && <StatusBadge>{p.track}</StatusBadge>}
                          {p.tier && (
                            <span className={kind === "lld" ? "ml-1 text-xs text-muted-foreground" : "text-sm"}>{p.tier}</span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <StatusBadge tone={STATUS[p.status].tone}>{STATUS[p.status].label}</StatusBadge>
                          {p._count.sessions > 0 && (
                            <Link href={`/${kind}/tracker`} className="ml-1 text-xs text-muted-foreground hover:underline">
                              {p._count.sessions} sessions
                            </Link>
                          )}
                        </TableCell>
                        <TimeCells p={p} />
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          );
        })}

        {guides.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Guides</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-3 md:grid-cols-2">
                {guides.map((g) => (
                  <li key={g.id}>
                    <Link href={`/doc/${g.id}`} className="block rounded-lg border p-3 transition-colors hover:bg-muted">
                      <div className="font-medium">{g.title}</div>
                      {g.summary && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{g.summary}</p>}
                    </Link>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}

// ─── Guides ───────────────────────────────────────────────────────────────────

type Guide = DocumentRow & { planNumber: number | null; about: boolean };

/**
 * Study guides for one track. System design guides live under `system-design/{hld,fsd}/`;
 * files at the top of `system-design/` are shared by both rounds. A guide that opens with
 * "Plan #N" walks through that plan system.
 */
async function guidesFor(kind: DesignKind): Promise<Guide[]> {
  const docs = await api.documents(TRACK[kind].guideKind);
  const rel = (d: DocumentRow) => d.sourcePath?.replace(/^interviews\/system-design\//, "") ?? "";
  const mine = kind === "lld" ? docs : docs.filter((d) => rel(d).startsWith(`${kind}/`) || !rel(d).includes("/"));
  return Promise.all(
    mine.map(async (d) => {
      const about = kind !== "lld" && (!rel(d).includes("/") || rel(d).endsWith("/README.md"));
      const head = about ? "" : ((await api.document(d.id).catch(() => null))?.content ?? d.summary ?? "").slice(0, 800);
      const plan = head.match(/Plan #(\d+)/)?.[1];
      return { ...d, planNumber: plan ? Number(plan) : null, about };
    }),
  );
}

function GuideCards({ guides, label }: { guides: Guide[]; label?: (g: Guide) => string | null }) {
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {guides.map((g) => (
        <li key={g.id}>
          <Link href={`/doc/${g.id}`} className="block h-full rounded-lg border p-3 transition-colors hover:bg-muted">
            {label?.(g) && <div className="mb-1 text-xs font-medium text-primary">{label(g)}</div>}
            <div className="font-medium">{g.title}</div>
            {g.summary && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{g.summary}</p>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** One round's study guides: full-system walkthroughs (tied to a plan system), concept notes, and how the round works. */
export async function DesignGuides({ kind }: { kind: Exclude<DesignKind, "lld"> }) {
  const [guides, problems] = await Promise.all([guidesFor(kind), api.designProblems(kind)]);
  const name = new Map(problems.map((p) => [p.number, p.name]));
  const walkthroughs = guides.filter((g) => g.planNumber).sort((a, b) => a.planNumber! - b.planNumber!);
  const concepts = guides.filter((g) => !g.planNumber && !g.about);
  const about = guides.filter((g) => g.about);
  const covered = new Set(walkthroughs.map((g) => g.planNumber)).size; // extra guides can share a plan system

  return (
    <>
      <PageHeader
        title="Guides"
        description={`Study material for ${TRACK[kind].name}. ${covered} of ${problems.length} plan systems have a walkthrough.`}
      />
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>System walkthroughs ({walkthroughs.length})</CardTitle>
            <CardDescription>A full 45-minute design of one system in the plan.</CardDescription>
          </CardHeader>
          <CardContent>
            {walkthroughs.length === 0 ? (
              <EmptyState>No walkthroughs yet.</EmptyState>
            ) : (
              <GuideCards guides={walkthroughs} label={(g) => `Plan #${g.planNumber} · ${name.get(g.planNumber!) ?? ""}`} />
            )}
          </CardContent>
        </Card>
        {concepts.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Concepts ({concepts.length})</CardTitle>
              <CardDescription>One idea explained on its own, used across many designs.</CardDescription>
            </CardHeader>
            <CardContent>
              <GuideCards guides={concepts} />
            </CardContent>
          </Card>
        )}
        {about.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>About the round</CardTitle>
            </CardHeader>
            <CardContent>
              <GuideCards guides={about} />
            </CardContent>
          </Card>
        )}
      </div>
    </>
  );
}
