import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { env } from "@server/config/env";
import { prisma } from "@server/lib/db";
import { listLessons } from "@server/features/documents/documents.service";
import { listSessions } from "@server/features/design/design.service";

/**
 * The schedulers set up for this repo, read live from the machine (nothing is stored):
 *   - systemd user timers whose service runs something inside the repo (e.g. daily-lesson.timer)
 *   - crontab lines that mention the repo
 * Plus the lesson gate the nightly run asks before building a new lesson (bottom of the file).
 * Read-only: the page shows what runs and when; installing or changing a timer stays in scripts/.
 */

const run = promisify(execFile);

export interface Scheduler {
  id: string;
  source: "systemd" | "cron";
  name: string;
  description: string | null;
  enabled: boolean;
  /** systemd: active / inactive; cron: always "active" */
  state: string;
  running: boolean;
  /** Calendar expressions and relative triggers, e.g. "*-*-* 23:00:00", "2min after boot" */
  schedules: string[];
  /** Catch up a missed run after the machine was off (systemd Persistent=) */
  persistent: boolean;
  nextRun: string | null;
  lastRun: string | null;
  lastResult: string | null;
  lastExitCode: number | null;
  command: string;
  unitFile: string | null;
  /** The header comment of the script it runs, when that script is in the repo */
  about: string | null;
  recentLog: { time: string; message: string }[];
}

const repoRoot = () => path.resolve(env.CONTENT_ROOT);

async function sh(cmd: string, args: string[]): Promise<string> {
  try {
    return (await run(cmd, args, { timeout: 5000, maxBuffer: 1024 * 1024 })).stdout;
  } catch {
    return ""; // tool missing (no systemd / no crontab): that source just has nothing to show
  }
}

/** `systemctl show` output → property → every value (TimersCalendar repeats once per trigger). */
async function showUnit(unit: string): Promise<Map<string, string[]>> {
  const out = await sh("systemctl", ["--user", "show", unit, "--timestamp=unix"]);
  const props = new Map<string, string[]>();
  for (const line of out.split("\n")) {
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq);
    props.set(key, [...(props.get(key) ?? []), line.slice(eq + 1)]);
  }
  return props;
}

const one = (props: Map<string, string[]>, key: string) => props.get(key)?.[0] || null;

/** "@1793190600" → ISO; systemd prints "" or "n/a" when it never ran. */
function unixTime(value: string | null): string | null {
  const m = value?.match(/^@(\d+)$/);
  return m && m[1] !== "0" ? new Date(Number(m[1]) * 1000).toISOString() : null;
}

const monotonicLabels: Record<string, string> = {
  OnStartupUSec: "after login / boot",
  OnBootUSec: "after boot",
  OnActiveUSec: "after the timer starts",
  OnUnitActiveUSec: "after the last run started",
  OnUnitInactiveUSec: "after the last run finished",
};

function timerSchedules(props: Map<string, string[]>): string[] {
  const calendar = (props.get("TimersCalendar") ?? []).flatMap((v) => v.match(/OnCalendar=(.+?) ;/)?.[1] ?? []);
  const relative = (props.get("TimersMonotonic") ?? []).flatMap((v) => {
    const m = v.match(/\{ (\w+)=(\S+) ;/);
    return m ? [`${m[2]} ${monotonicLabels[m[1]] ?? m[1]}`] : [];
  });
  return [...calendar, ...relative];
}

/** Leading `#` lines of a script inside the repo (after the shebang): what it does, in its own words. */
async function scriptHeader(file: string | null): Promise<string | null> {
  if (!file || !path.resolve(file).startsWith(repoRoot() + path.sep)) return null;
  const text = await readFile(file, "utf8").catch(() => "");
  const lines: string[] = [];
  for (const line of text.split("\n").slice(text.startsWith("#!") ? 1 : 0)) {
    if (!line.startsWith("#")) break;
    lines.push(line.replace(/^# ?/, ""));
  }
  return lines.join("\n").trim() || null;
}

async function journal(service: string): Promise<Scheduler["recentLog"]> {
  const out = await sh("journalctl", ["--user", "-u", service, "-n", "300", "--no-pager", "-o", "short-iso"]);
  return out
    .split("\n")
    .flatMap((line) => {
      // 2026-10-28T17:00:08+05:30 host run.sh[294581]: message
      const m = line.match(/^(\S+) \S+ [^:]+: (.*)$/);
      return m ? [{ time: m[1], message: m[2] }] : [];
    })
    .filter((l) => !/^(Starting|Finished) \S+\.service\b/.test(l.message)) // hourly no-op runs: noise
    .slice(-30);
}

async function systemdTimers(): Promise<Scheduler[]> {
  const list = await sh("systemctl", ["--user", "list-units", "--type=timer", "--all", "--plain", "--no-legend"]);
  const timers = list.split("\n").flatMap((l) => l.trim().split(/\s+/)[0] || []);
  const root = repoRoot();

  const found = await Promise.all(
    timers.map(async (timer): Promise<Scheduler | null> => {
      const t = await showUnit(timer);
      const service = one(t, "Unit") ?? timer.replace(/\.timer$/, ".service");
      const s = await showUnit(service);
      const execStart = one(s, "ExecStart") ?? "";
      const workDir = one(s, "WorkingDirectory") ?? "";
      if (!execStart.includes(root) && !workDir.startsWith(root)) return null;

      const script = execStart.match(/path=(\S+) ;/)?.[1] ?? null;
      const exit = one(s, "ExecMainStatus");
      return {
        id: timer,
        source: "systemd",
        name: timer.replace(/\.timer$/, ""),
        description: one(t, "Description"),
        enabled: one(t, "UnitFileState") === "enabled",
        state: one(t, "ActiveState") ?? "unknown",
        running: one(s, "ActiveState") === "activating" || one(s, "ActiveState") === "active",
        schedules: timerSchedules(t),
        persistent: one(t, "Persistent") === "yes",
        nextRun: unixTime(one(t, "NextElapseUSecRealtime")),
        lastRun: unixTime(one(t, "LastTriggerUSec")),
        lastResult: unixTime(one(t, "LastTriggerUSec")) ? one(s, "Result") : null,
        lastExitCode: exit === null ? null : Number(exit),
        command: execStart.match(/argv\[\]=(.+?) ;/)?.[1] ?? script ?? "",
        unitFile: one(t, "FragmentPath"),
        about: await scriptHeader(script),
        recentLog: await journal(service),
      };
    })
  );
  return found.filter((x): x is Scheduler => x !== null);
}

async function cronJobs(): Promise<Scheduler[]> {
  const root = repoRoot();
  const lines = (await sh("crontab", ["-l"])).split("\n").filter((l) => l.trim() && !l.trim().startsWith("#"));
  return lines
    .filter((l) => l.includes(root))
    .map((line, i) => {
      // "@daily cmd" or "m h dom mon dow cmd"
      const parts = line.trim().split(/\s+/);
      const n = parts[0].startsWith("@") ? 1 : 5;
      return {
        id: `cron-${i + 1}`,
        source: "cron" as const,
        name: path.basename(parts[n] ?? "cron job"),
        description: null,
        enabled: true,
        state: "active",
        running: false,
        schedules: [parts.slice(0, n).join(" ")],
        persistent: false,
        nextRun: null,
        lastRun: null,
        lastResult: null,
        lastExitCode: null,
        command: parts.slice(n).join(" "),
        unitFile: null,
        about: null,
        recentLog: [],
      };
    });
}

export async function listSchedulers(): Promise<Scheduler[]> {
  const [timers, cron] = await Promise.all([systemdTimers(), cronJobs()]);
  return [...timers, ...cron];
}

// ─── Lesson gate: one class at a time ─────────────────────────────────────────

export interface TrackGate {
  track: "DSA" | "LLD" | "HLD" | "SD"; // SD = frontend system design
  /** null = that track has nothing assigned yet, so it doesn't hold anything back */
  over: boolean | null;
  open: string[];
  done: string[];
}

export interface LessonGate {
  date: string;
  /** true → the nightly run may build a new lesson for `date` */
  ready: boolean;
  reason: string;
  previousLesson: { date: string; title: string } | null;
  tracks: TrackGate[];
}

const OPEN_VERDICTS = ["pending", "skipped"];

/**
 * Student rule (2026-10-28): DSA, LLD and HLD each get a new class only when the previous
 * class is over. The nightly run builds a new lesson only if at least one track's previous
 * class is over (otherwise the new lesson would be the same open work again); the lesson
 * itself carries every still-open class unchanged (interviews/program/daily-lesson.md).
 *   DSA: every non-optional new problem of the last lesson that had one is solved
 *   LLD: the latest module session has a verdict (not pending / skipped)
 *   HLD: a backend story (track hld) passed its HLD check (/hld-check) since the last lesson, or the
 *        latest HLD session is interview-ready. A write-up alone isn't enough: Claude has to be satisfied.
 *   SD:  the same for frontend system design (stories with track fsd, sessions of kind fsd).
 */
export async function lessonGate(date: string): Promise<LessonGate> {
  // Independent reads: run them together (the DB is remote, so sequential awaits add up)
  const [allLessons, lldSessions, hldSessions, fsdSessions, stories] = await Promise.all([
    listLessons(),
    listSessions("lld"),
    listSessions("hld"),
    listSessions("fsd"),
    prisma.story.findMany({ include: { document: { select: { title: true } } } }),
  ]);
  const sessionsByKind = { lld: lldSessions, hld: hldSessions, fsd: fsdSessions };
  const lessons = allLessons.filter((l) => l.date && l.date < date);
  const previous = lessons[0];
  if (!previous?.date) {
    return { date, ready: true, reason: "No earlier lesson", previousLesson: null, tracks: [] };
  }
  const since = previous.date;

  const withNew = lessons.find((l) => l.problems.some((p) => p.role === "new" && !p.optional));
  const newProblems = withNew?.problems.filter((p) => p.role === "new" && !p.optional) ?? [];
  const lcLabel = (p: (typeof newProblems)[number]) => `LC ${p.lcNumber}${p.title ? ` ${p.title}` : ""}`;
  const dsa: TrackGate = {
    track: "DSA",
    over: newProblems.length ? newProblems.every((p) => p.done) : null,
    open: newProblems.filter((p) => !p.done).map(lcLabel),
    done: newProblems.filter((p) => p.done).map(lcLabel),
  };

  const sessionGate = (kind: "lld" | "hld" | "fsd", isOver = (verdict: string) => !OPEN_VERDICTS.includes(verdict)) => {
    const latest = sessionsByKind[kind][0];
    if (!latest) return null;
    const label = `${latest.project ? `${latest.project} · ` : ""}${latest.task}`.slice(0, 120);
    return { over: isOver(latest.verdict), label };
  };

  const lldSession = sessionGate("lld");
  const lld: TrackGate = {
    track: "LLD",
    over: lldSession ? lldSession.over : null,
    open: lldSession && !lldSession.over ? [lldSession.label] : [],
    done: lldSession?.over ? [lldSession.label] : [],
  };

  const storyLabel = (s: (typeof stories)[number]) => `Story #${s.number} ${s.document.title}`;
  // Backend HLD and frontend system design are separate rounds, so separate classes
  const designGate = (track: "hld" | "fsd", name: "HLD" | "SD"): TrackGate => {
    const own = stories.filter((s) => s.track === track);
    const passed = own.filter((s) => s.passedAt && s.passedAt >= since);
    const shown = own.filter((s) => s.status !== "passed" && s.lastShown && s.lastShown >= since);
    const session = sessionGate(track, (verdict) => verdict === "interview-ready");
    return {
      track: name,
      over: passed.length > 0 || session?.over ? true : shown.length || session ? false : null,
      open: [...shown.map(storyLabel), ...(session && !session.over ? [session.label] : [])],
      done: [...passed.map(storyLabel), ...(session?.over ? [session.label] : [])],
    };
  };
  const hld = designGate("hld", "HLD");
  const sd = designGate("fsd", "SD");

  const tracks = [dsa, lld, hld, sd];
  const over = tracks.filter((t) => t.over === true).map((t) => t.track);
  const assigned = tracks.some((t) => t.over !== null);
  const ready = over.length > 0 || !assigned;
  return {
    date,
    ready,
    reason: ready
      ? assigned
        ? `Previous class over: ${over.join(", ")}`
        : "Nothing assigned yet"
      : `Waiting: no DSA, LLD, HLD or frontend SD class from ${since} is over yet`,
    previousLesson: { date: since, title: previous.title },
    tracks,
  };
}
