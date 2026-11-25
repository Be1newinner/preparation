import Link from "next/link";
import { Suspense } from "react";
import type { Metadata } from "next";
import { api, type TeamDecision } from "@/lib/api";
import { Markdown } from "@/components/markdown";
import { PageHeader, PageSkeleton, StatusBadge, type Tone } from "@/components/dashboard";
import { TeamMessageForm, VetoButton } from "@/components/team-inbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Team" };

export default function TeamPage() {
  return (
    <>
      <PageHeader
        title="Team"
        description="An AI team improves your program every night, at most 2 small changes. Your word overrides it: tell it anything here, or veto a decision."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Team />
      </Suspense>
    </>
  );
}

const stateTone: Record<TeamDecision["state"], Tone> = {
  active: "warning",
  unclear: "warning",
  kept: "success",
  reverted: "danger",
  vetoed: "neutral",
  closed: "neutral",
};

async function Team() {
  const [inbox, decisions, needs, meetings, status] = await Promise.all([
    api.teamInbox(),
    api.teamDecisions(),
    api.teamNeeds(),
    api.teamMeetings(),
    api.teamStatus(),
  ]);
  // A veto waiting for tonight's meeting
  const vetoPending = new Set(
    inbox.filter((i) => !i.handledAt).flatMap((i) => [...i.text.matchAll(/VETO D(\d+)/gi)].map((m) => Number(m[1])))
  );
  const active = decisions.filter((d) => d.state === "active" || d.state === "unclear").reverse();
  const past = decisions.filter((d) => !active.includes(d)).reverse();
  const openNeeds = needs.filter((n) => n.open);
  const messages = [...inbox].reverse();

  return (
    <div className="flex flex-col gap-6">
      {status.running && (
        <p className="rounded-lg border px-4 py-3 text-sm">
          The team is meeting right now. Messages you send still reach it tonight or tomorrow night.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Tell the team</CardTitle>
          <CardDescription>A preference, a request, or news (&ldquo;I have an interview on 2027-02-10&rdquo;). Read first every night.</CardDescription>
        </CardHeader>
        <CardContent>
          <TeamMessageForm />
        </CardContent>
      </Card>

      {openNeeds.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Needs you ({openNeeds.length})</CardTitle>
            <CardDescription>Things only you can do: changes to protected files, or real-world actions.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y">
              {openNeeds.map((n) => (
                <li key={n.id} className="flex flex-col gap-1 py-3 text-sm">
                  <span className="text-xs text-muted-foreground tabular-nums">{n.date}</span>
                  <Markdown>{n.what}</Markdown>
                  <div className="text-muted-foreground">
                    <Markdown>{`**Why:** ${n.why}`}</Markdown>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Running now ({active.length})</CardTitle>
          <CardDescription>Changes being tested. Each is judged on its check date: kept, given more time, or reverted.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col divide-y">
            {active.map((d) => (
              <li key={d.number} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:gap-4">
                <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                    <span className="font-medium text-foreground">D{d.number}</span>
                    <span>{d.date}</span>
                    <span>· check by {d.checkBy}</span>
                    <StatusBadge tone={stateTone[d.state]}>{d.state}</StatusBadge>
                  </div>
                  <Markdown>{d.decision}</Markdown>
                </div>
                <VetoButton number={d.number} pending={vetoPending.has(d.number)} />
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Your messages</CardTitle>
          <CardDescription>Newest first, with the team&apos;s answer.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col divide-y">
            {messages.map((m) => (
              <li key={m.id} className="flex flex-col gap-1.5 py-3 text-sm">
                <span className="text-xs text-muted-foreground tabular-nums">{m.date}</span>
                <Markdown>{m.text}</Markdown>
                {m.handledAt ? (
                  <div className="rounded-lg bg-muted px-3 py-2">
                    <div className="mb-1 text-xs text-muted-foreground tabular-nums">Team, {m.handledAt}</div>
                    <Markdown>{m.response ?? ""}</Markdown>
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground">Waiting for tonight&apos;s meeting</span>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <details className="group rounded-xl ring-1 ring-foreground/10">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium">Past decisions ({past.length})</summary>
        <ul className="flex flex-col divide-y px-4 pb-2">
          {past.map((d) => (
            <li key={d.number} className="flex flex-col gap-1 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                <span className="font-medium text-foreground">D{d.number}</span>
                <span>{d.date}</span>
                <StatusBadge tone={stateTone[d.state]}>{d.state}</StatusBadge>
              </div>
              <Markdown>{d.decision}</Markdown>
              <div className="text-muted-foreground">
                <Markdown>{d.status}</Markdown>
              </div>
            </li>
          ))}
        </ul>
      </details>

      <details className="group rounded-xl ring-1 ring-foreground/10">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium">Meeting notes ({meetings.length})</summary>
        <ul className="flex flex-col divide-y px-4 pb-2">
          {meetings.map((m) => (
            <li key={m.id} className="py-2 text-sm">
              <Link href={`/doc/${m.id}`} className="hover:underline">
                <span className="tabular-nums text-muted-foreground">{m.date}</span> {m.title}
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
