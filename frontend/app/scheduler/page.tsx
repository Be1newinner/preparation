import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { api, type LessonGate, type Scheduler } from "@/lib/api";
import { addDays, todayIso } from "@/lib/dates";
import { PageHeader, PageSkeleton, StatCard, StatusBadge, type Tone } from "@/components/dashboard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";

export const metadata: Metadata = { title: "Scheduler" };

export default function SchedulerPage() {
  return (
    <>
      <PageHeader
        title="Scheduler"
        description="Every systemd timer and cron job that runs something in this repo, read live from the machine. To change one, edit its install script in scripts/."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Schedulers />
      </Suspense>
    </>
  );
}

/** "Wed 28 Oct, 23:00" in local time */
const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
    : "—";

/** "in 47 min", "3 h ago" */
function relative(iso: string | null): string {
  if (!iso) return "";
  const min = Math.round((Date.parse(iso) - Date.now()) / 60_000);
  const abs = Math.abs(min);
  const span = abs < 60 ? `${abs} min` : abs < 48 * 60 ? `${Math.round(abs / 60)} h` : `${Math.round(abs / 1440)} days`;
  return min >= 0 ? `in ${span}` : `${span} ago`;
}

function statusOf(s: Scheduler): { tone: Tone; label: string } {
  if (s.running) return { tone: "warning", label: "running" };
  if (!s.enabled || s.state !== "active") return { tone: "danger", label: s.enabled ? s.state : "disabled" };
  if (s.lastResult && s.lastResult !== "success") return { tone: "danger", label: `last run: ${s.lastResult}` };
  return { tone: "success", label: "active" };
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <TableRow>
      <TableCell className="w-36 align-top text-muted-foreground">{label}</TableCell>
      <TableCell className="whitespace-normal align-top">{children}</TableCell>
    </TableRow>
  );
}

function SchedulerCard({ s }: { s: Scheduler }) {
  const status = statusOf(s);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          <code>{s.name}</code>
          <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
          <StatusBadge>{s.source === "systemd" ? "systemd user timer" : "cron"}</StatusBadge>
        </CardTitle>
        {s.description && <CardDescription>{s.description}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Table>
          <TableBody>
            <Row label="Runs">
              <div className="flex flex-wrap gap-1.5">
                {s.schedules.map((x) => (
                  <code key={x} className="rounded bg-muted px-1.5 py-0.5 text-xs">
                    {x}
                  </code>
                ))}
                {s.persistent && (
                  <span className="text-xs text-muted-foreground">· catches up a run missed while the machine was off</span>
                )}
              </div>
            </Row>
            <Row label="Next run">
              <span className="tabular-nums">{when(s.nextRun)}</span>{" "}
              <span className="text-xs text-muted-foreground">{relative(s.nextRun)}</span>
            </Row>
            <Row label="Last run">
              <span className="tabular-nums">{when(s.lastRun)}</span>{" "}
              <span className="text-xs text-muted-foreground">
                {relative(s.lastRun)}
                {s.lastResult && ` · ${s.lastResult}${s.lastExitCode ? ` (exit ${s.lastExitCode})` : ""}`}
              </span>
            </Row>
            <Row label="Command">
              <code className="break-all text-xs">{s.command}</code>
            </Row>
            {s.unitFile && (
              <Row label="Unit file">
                <code className="break-all text-xs">{s.unitFile}</code>
              </Row>
            )}
          </TableBody>
        </Table>
        {s.about && (
          <details className="rounded-lg border px-4 py-2 text-sm">
            <summary className="cursor-pointer font-medium">What it does</summary>
            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-xs text-muted-foreground">{s.about}</pre>
          </details>
        )}
        {s.recentLog.length > 0 && (
          <details className="rounded-lg border px-4 py-2 text-sm">
            <summary className="cursor-pointer font-medium">Recent log ({s.recentLog.length} lines)</summary>
            <div className="mt-2 max-h-96 overflow-auto font-mono text-xs">
              {[...s.recentLog].reverse().map((l, i) => (
                <div key={i} className="flex gap-3 py-0.5">
                  <span className="shrink-0 tabular-nums text-muted-foreground">{when(l.time)}</span>
                  <span className={/FAILED|gave up|error/i.test(l.message) ? "text-destructive" : ""}>{l.message}</span>
                </div>
              ))}
            </div>
          </details>
        )}
      </CardContent>
    </Card>
  );
}

const trackTone = (over: boolean | null): Tone => (over === true ? "success" : over === false ? "warning" : "neutral");
const trackLabel = (over: boolean | null) => (over === true ? "over: moves on" : over === false ? "open: carried" : "not started");

/** What the next lesson waits for: DSA, LLD, HLD and frontend SD each move on only when the previous class is over. */
const GATE_LABEL: Record<string, string> = { HLD: "HLD (backend)", SD: "Frontend SD" };
function GateCard({ gate }: { gate: LessonGate }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          Next lesson ({gate.date})
          <StatusBadge tone={gate.ready ? "success" : "warning"}>{gate.ready ? "will be built" : "waiting"}</StatusBadge>
        </CardTitle>
        <CardDescription>
          One class at a time: a track gets a new class only when its previous one is over. While every track is
          still open, no new lesson is built and today.md stays on {gate.previousLesson?.date ?? "the last lesson"}.{" "}
          {gate.reason}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableBody>
            {gate.tracks.map((t) => (
              <Row key={t.track} label={GATE_LABEL[t.track] ?? t.track}>
                <div className="flex flex-col gap-1">
                  <StatusBadge tone={trackTone(t.over)} className="w-fit">
                    {trackLabel(t.over)}
                  </StatusBadge>
                  {t.open.map((x) => (
                    <span key={x} className="text-sm">
                      ⬜ {x}
                    </span>
                  ))}
                  {t.done.map((x) => (
                    <span key={x} className="text-sm text-muted-foreground">
                      ✅ {x}
                    </span>
                  ))}
                </div>
              </Row>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

async function Schedulers() {
  const tomorrow = addDays(todayIso(), 1);
  const [schedulers, gate] = await Promise.all([api.schedulers(), api.lessonGate(tomorrow)]);
  const next = schedulers
    .map((s) => s.nextRun)
    .filter((x): x is string => x !== null)
    .sort()[0];
  const failing = schedulers.filter((s) => statusOf(s).tone === "danger").length;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Schedulers" value={schedulers.length} hint={`${schedulers.filter((s) => s.enabled).length} enabled`} />
        <StatCard label="Next run" value={next ? relative(next) : "—"} hint={when(next ?? null)} />
        <StatCard label="Needs attention" value={failing} hint="disabled or last run failed" />
        <StatCard label="Next lesson" value={gate.ready ? "ready" : "waiting"} hint="for an open class to finish" />
      </div>
      <GateCard gate={gate} />
      {schedulers.length === 0 ? (
        <p className="rounded-lg border px-4 py-3 text-sm text-muted-foreground">
          No timers or cron jobs point at this repo. Install the nightly lesson with{" "}
          <code className="rounded bg-muted px-1">scripts/daily-lesson/install.sh</code>.
        </p>
      ) : (
        schedulers.map((s) => <SchedulerCard key={s.id} s={s} />)
      )}
    </div>
  );
}
