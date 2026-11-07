import Link from "next/link";
import { api, type DesignKind, type DesignProblem, type DesignSession } from "@/lib/api";
import { Markdown } from "@/components/markdown";
import { PageHeader, StatCard, StatusBadge, type Tone } from "@/components/dashboard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

/** LLD, HLD and frontend SD have the same three pages (Tracker, Learnings, Plan), rendered from one set of components. */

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
    rep: "45-minute backend designs: requirements → numbers → APIs + data model → components → deep dive → trade-offs",
    guideKind: "system-design",
  },
  fsd: {
    name: "Frontend system design",
    unit: "system",
    units: "systems",
    rep: "45-minute frontend designs (RADIO): requirements → component architecture + state → data model → API → optimizations",
    guideKind: "system-design",
  },
} as const;

const SHORT: Record<DesignKind, string> = { lld: "LLD", hld: "HLD", fsd: "frontend SD" };

const STATUS: Record<DesignProblem["status"], { tone: Tone; label: string }> = {
  todo: { tone: "neutral", label: "to do" },
  "in-progress": { tone: "warning", label: "in progress" },
  practised: { tone: "success", label: "practised" },
  "interview-ready": { tone: "success", label: "✅ interview-ready" },
};

const VERDICT: Record<DesignSession["verdict"], { tone: Tone; label: string }> = {
  "interview-ready": { tone: "success", label: "✅ interview-ready" },
  "works-but": { tone: "warning", label: "🟡 works, but…" },
  wrong: { tone: "danger", label: "❌ wrong / incomplete" },
  pending: { tone: "neutral", label: "⬜ pending" },
  skipped: { tone: "neutral", label: "⬜ not attempted" },
};

function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">{children}</p>;
}

// ─── Task brief (what the open session asks you to build) ─────────────────────

/** Body of a `## Heading` (or `### Heading…`) section, up to the next heading of the same or higher level. */
function section(md: string, level: 2 | 3, startsWith: string): string | null {
  const lines = md.split("\n");
  const hashes = "#".repeat(level);
  const start = lines.findIndex((l) => l.startsWith(`${hashes} ${startsWith}`));
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => i > start && /^#{1,3} /.test(l) && l.match(/^#+/)![0].length <= level);
  return lines.slice(start + 1, end < 0 ? undefined : end).join("\n").trim();
}

/**
 * The project README holds the question ("## The question") and, per module, what was asked and
 * when it's done ("### Module N: …" → "- **What was asked:** …"). Links to removed files are dropped.
 */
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
    <Card id="task" className="scroll-mt-20 ring-2 ring-primary/30">
      <CardHeader>
        <CardDescription>
          Your task · session #{session.number} · {session.date}
          {session.mode ? ` · ${session.mode}` : ""}
        </CardDescription>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        {b.question ? (
          <div>
            <div className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">The question</div>
            <Markdown>{b.question}</Markdown>
          </div>
        ) : (
          problem && (
            <div>
              <div className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">The build</div>
              <p>
                {problem.name}: {problem.testing}
              </p>
              {problem.notes && <p className="text-muted-foreground">{problem.notes}</p>}
            </div>
          )
        )}
        {b.want && (
          <div>
            <div className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">This module asks for</div>
            <Markdown>{b.want}</Markdown>
          </div>
        )}
        {b.doneWhen && (
          <div className="rounded-lg bg-muted/50 p-3">
            <div className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">Done when</div>
            <Markdown>{b.doneWhen.replace(/^:\s*/, "")}</Markdown>
          </div>
        )}
        <div>
          <div className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">Today&apos;s step</div>
          <Markdown>{session.task}</Markdown>
        </div>
        {readme && (
          <Link href={`/doc/source/${readmePath}`} className="text-sm underline">
            Full project README (design so far, review notes, issues to fix)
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
  const carried = sessions.filter((s) => s.verdict === "skipped").length;
  // The class is open while the latest session has no verdict yet (same rule as the Today page and the lesson gate)
  const open =
    stats.latestSession && (stats.latestSession.verdict === "pending" || stats.latestSession.verdict === "skipped")
      ? stats.latestSession
      : null;

  return (
    <>
      <PageHeader title="Sessions" description={`Every practice session, newest first. ${t.rep}.`} />
      <div className="flex flex-col gap-6">
        {open && <TaskBrief session={open} problem={problems.find((p) => p.number === open.problem?.number)} />}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label={`${t.units} started`}
            value={`${stats.problems - (stats.byStatus.todo ?? 0)} / ${stats.problems}`}
            hint={`${stats.byStatus["interview-ready"] ?? 0} interview-ready`}
          />
          <StatCard label="Sessions attempted" value={attempted} hint={`of ${stats.sessions} assigned`} />
          <StatCard
            label="Not attempted"
            value={carried}
            hint={carried ? "carried over to a later day" : "nothing carried over"}
          />
          <StatCard
            label="Avg score"
            value={stats.avgScore === null ? "—" : `${stats.avgScore.toFixed(1)} / 5`}
            hint="review score, else self score"
          />
        </div>

        {(stats.inProgress.length > 0 || stats.nextPlanned) && (
          <Card className="ring-2 ring-primary/20">
            <CardHeader>
              <CardDescription>Working on</CardDescription>
              <CardTitle>
                {stats.inProgress.length
                  ? stats.inProgress.map((p) => `#${p.number} ${p.name}`).join(", ")
                  : "Nothing in progress"}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-1 text-sm text-muted-foreground">
              {stats.latestSession && (
                <span>
                  Latest: {stats.latestSession.date} · {stats.latestSession.task}
                </span>
              )}
              {stats.nextPlanned && (
                <span>
                  Next in the plan: #{stats.nextPlanned.number} {stats.nextPlanned.name} (Week{" "}
                  {stats.nextPlanned.plannedWeek})
                </span>
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Session log ({sessions.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {sessions.length === 0 ? (
              <EmptyState>
                No {SHORT[kind]} sessions yet. They start in the week the plan schedules the first {t.unit}.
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
  const t = TRACK[kind];
  const learnings = await api.designLearnings(kind);
  return (
    <>
      <PageHeader
        title="My mistakes"
        description="Mistakes that keep coming back, and where each one happened."
      />
      {learnings.length === 0 ? (
        <EmptyState>
          No {SHORT[kind]} learnings yet. The first one gets written after your first reviewed {t.unit}.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-4">
          {learnings.map((l) => (
            <Card key={l.number}>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2">
                  <span className="text-muted-foreground">§{l.number}</span>
                  {l.repeatCount > 1 && <StatusBadge tone="warning">happened {l.repeatCount}×</StatusBadge>}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-[1fr_1fr]">
                <div>
                  <div className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">The mistake</div>
                  <Markdown>{l.mistake}</Markdown>
                  <div className="mt-2 text-xs text-muted-foreground">
                    Seen in: <Markdown>{l.seenIn}</Markdown>
                  </div>
                </div>
                <div className="rounded-lg bg-muted/50 p-3">
                  <div className="mb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">The rule</div>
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
  const [problems, lessons, guides] = await Promise.all([
    api.designProblems(kind),
    api.lessons(),
    api.documents(t.guideKind),
  ]);
  const currentWeek = lessons.find((l) => l.week)?.week ?? null;
  const weeks = [...new Set(problems.map((p) => p.plannedWeek))].sort((a, b) => (a ?? 99) - (b ?? 99));

  return (
    <>
      <PageHeader
        title="Plan"
        description={`${problems.length} ${t.units} in the order the 12-week plan schedules them. ${t.rep}.`}
      />
      <div className="flex flex-col gap-6">
        {weeks.map((week) => {
          const items = problems.filter((p) => p.plannedWeek === week);
          const isCurrent = week !== null && week === currentWeek;
          return (
            <Card key={week ?? "later"} className={isCurrent ? "ring-2 ring-primary/30" : undefined}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {week === null ? "Not scheduled yet (extra practice)" : `Week ${week}`}
                  {isCurrent && <StatusBadge tone="success">this week</StatusBadge>}
                  {week !== null && currentWeek !== null && week < currentWeek && (
                    <StatusBadge tone="warning">earlier week</StatusBadge>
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
              <CardTitle>Guides & rules</CardTitle>
              <CardDescription>How to run a rep, frameworks and resources</CardDescription>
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
