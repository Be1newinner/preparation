import { Stack, useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAction, useApi } from "@/api/hooks";
import { paths, writes } from "@/api/endpoints";
import type { TeamDecision, TeamInboxItem, TeamMeeting, TeamNeed } from "@/api/types";
import { MarkdownText } from "@/components/markdown/MarkdownText";
import { Badge, Body, Button, Card, CardTitle, Collapsible, EmptyState, ErrorText, Notice, QueryScreen, Row, Small, TextArea } from "@/components/ui";
import { splitDecisions, vetoPending } from "@/lib/team";
import { decisionTone } from "@/lib/tones";
import { radius, space, useColors } from "@/theme";

/** Team (web: /team): the nightly AI team's decisions, what it needs from you, and your messages. */
export default function TeamScreen() {
  const inbox = useApi<TeamInboxItem[]>(paths.teamInbox);
  const decisions = useApi<TeamDecision[]>(paths.teamDecisions);
  const needs = useApi<TeamNeed[]>(paths.teamNeeds);
  const meetings = useApi<TeamMeeting[]>(paths.teamMeetings);
  const status = useApi<{ running: boolean; since: string | null }>(paths.teamStatus);
  const router = useRouter();
  const c = useColors();
  return (
    <>
      <Stack.Screen options={{ title: "Team" }} />
      <QueryScreen queries={[inbox, decisions, needs, meetings, status]}>
        {() => {
          const pending = vetoPending(inbox.data!);
          const { active, past } = splitDecisions(decisions.data!);
          const openNeeds = needs.data!.filter((n) => n.open);
          const messages = [...inbox.data!].reverse();
          return (
            <>
              <Body muted>
                An AI team improves your program every night, at most 2 small changes. Your word overrides it: tell it anything here,
                or veto a decision.
              </Body>
              {status.data!.running ? (
                <Notice>The team is meeting right now. Messages you send still reach it tonight or tomorrow night.</Notice>
              ) : null}

              <Card>
                <CardTitle>Tell the team</CardTitle>
                <Small>A preference, a request, or news (&ldquo;I have an interview on 2027-02-10&rdquo;). Read first every night.</Small>
                <MessageForm />
              </Card>

              {openNeeds.length > 0 ? (
                <Card>
                  <CardTitle>Needs you ({openNeeds.length})</CardTitle>
                  <Small>Things only you can do: changes to protected files, or real-world actions.</Small>
                  {openNeeds.map((n) => (
                    <View key={n.id} style={[styles.item, { borderColor: c.border }]}>
                      <Small>{n.date}</Small>
                      <MarkdownText>{n.what}</MarkdownText>
                      <MarkdownText color={c.muted}>{`**Why:** ${n.why}`}</MarkdownText>
                    </View>
                  ))}
                </Card>
              ) : null}

              <Card>
                <CardTitle>Running now ({active.length})</CardTitle>
                <Small>Changes being tested. Each is judged on its check date: kept, given more time, or reverted.</Small>
                {active.length === 0 ? <EmptyState>Nothing under test.</EmptyState> : null}
                {active.map((d) => (
                  <View key={d.number} style={[styles.item, { borderColor: c.border }]}>
                    <Row>
                      <Text style={{ color: c.text, fontWeight: "700" }}>D{d.number}</Text>
                      <Small>
                        {d.date} · check by {d.checkBy}
                      </Small>
                      <Badge tone={decisionTone[d.state]}>{d.state}</Badge>
                    </Row>
                    <MarkdownText>{d.decision}</MarkdownText>
                    <VetoButton number={d.number} pending={pending.has(d.number)} />
                  </View>
                ))}
              </Card>

              <Card>
                <CardTitle>Your messages</CardTitle>
                <Small>Newest first, with the team&apos;s answer.</Small>
                {messages.length === 0 ? <EmptyState>No messages yet.</EmptyState> : null}
                {messages.map((m) => (
                  <View key={m.id} style={[styles.item, { borderColor: c.border }]}>
                    <Small>{m.date}</Small>
                    <MarkdownText>{m.text}</MarkdownText>
                    {m.handledAt ? (
                      <View style={[styles.answer, { backgroundColor: c.subtle }]}>
                        <Small>Team, {m.handledAt}</Small>
                        <MarkdownText>{m.response ?? ""}</MarkdownText>
                      </View>
                    ) : (
                      <Small>Waiting for tonight&apos;s meeting</Small>
                    )}
                  </View>
                ))}
              </Card>

              <Collapsible title={`Past decisions (${past.length})`}>
                {past.map((d) => (
                  <View key={d.number} style={[styles.item, { borderColor: c.border }]}>
                    <Row>
                      <Text style={{ color: c.text, fontWeight: "700" }}>D{d.number}</Text>
                      <Small>{d.date}</Small>
                      <Badge tone={decisionTone[d.state]}>{d.state}</Badge>
                    </Row>
                    <MarkdownText>{d.decision}</MarkdownText>
                    <MarkdownText color={c.muted}>{d.status}</MarkdownText>
                  </View>
                ))}
              </Collapsible>

              <Collapsible title={`Meeting notes (${meetings.data!.length})`}>
                {meetings.data!.map((m) => (
                  <Text
                    key={m.id}
                    style={{ color: c.primary, fontSize: 15, paddingVertical: 6 }}
                    accessibilityRole="link"
                    onPress={() => router.push(`/doc/${encodeURIComponent(m.id)}`)}
                  >
                    <Text style={{ color: c.muted }}>{m.date ?? ""} </Text>
                    {m.title}
                  </Text>
                ))}
              </Collapsible>
            </>
          );
        }}
      </QueryScreen>
    </>
  );
}

function MessageForm() {
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const { run, busy, error } = useAction();
  const send = async () => {
    const r = await run((cl) => writes.sendToTeam(cl, text.trim()));
    if (r.ok) {
      setText("");
      setSent(true);
    }
  };
  return (
    <View style={{ gap: space.sm }}>
      <TextArea
        label="Message"
        value={text}
        onChangeText={(v) => {
          setText(v);
          setSent(false);
        }}
        placeholder="e.g. SD studies are too long on weekdays…"
        editable={!busy}
        style={{ minHeight: 90 }}
      />
      <Button label={busy ? "Sending…" : "Send to the team"} loading={busy} disabled={!text.trim()} onPress={() => void send()} />
      {sent ? <Small>Sent. The team reads it tonight.</Small> : null}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

/** Veto a decision: two taps (ask, then confirm), because the team reverts it tonight. */
function VetoButton({ number, pending }: { number: number; pending: boolean }) {
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState(false);
  const { run, busy, error } = useAction();
  if (pending || done) return <Small>Veto sent: undone tonight</Small>;
  if (!asking) return <Button small variant="outline" label="Veto" onPress={() => setAsking(true)} />;
  return (
    <View style={{ gap: 4 }}>
      <Row>
        <Button
          small
          variant="danger"
          label={busy ? "Sending…" : `Veto D${number}`}
          loading={busy}
          onPress={() =>
            void run((cl) => writes.sendToTeam(cl, `VETO D${number}`)).then((r) => {
              if (r.ok) setDone(true);
            })
          }
        />
        <Button small variant="ghost" label="Keep it" disabled={busy} onPress={() => setAsking(false)} />
      </Row>
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  item: { gap: 6, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  answer: { borderRadius: radius.md, padding: space.md, gap: 4 },
});
