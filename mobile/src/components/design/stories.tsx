import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useAction, useApi } from "@/api/hooks";
import { paths, writes } from "@/api/endpoints";
import type { DocumentRow, OwnHldResult, StoryIdea, StoryTrack } from "@/api/types";
import { Badge, Body, Button, Collapsible, ErrorText, Input, Row, Small, TextArea } from "@/components/ui";
import { ROUND } from "@/lib/rounds";
import { radius, space, useColors } from "@/theme";

export const byStoryNumber = (a: DocumentRow, b: DocumentRow) => (a.story?.number ?? 0) - (b.story?.number ?? 0);

/** One story: its number and title, and Start / Continue check, or Passed. */
export function StoryRow({ d, highlight }: { d: DocumentRow; highlight?: boolean }) {
  const c = useColors();
  const router = useRouter();
  const s = d.story;
  return (
    <View style={[styles.row, { borderColor: c.border }]}>
      <Text style={{ color: c.text, fontSize: 15 }} onPress={() => router.push(`/doc/${encodeURIComponent(d.id)}`)} accessibilityRole="link">
        <Text style={{ color: c.muted }}>#{s?.number} </Text>
        <Text style={{ fontWeight: "500" }}>{d.title}</Text>
      </Text>
      <Row>
        {highlight ? <Badge tone="warning">Next lesson</Badge> : null}
        {s?.status === "passed" ? (
          <Badge tone="success">Passed</Badge>
        ) : (
          <>
            {s?.status === "written" ? <Badge>Written</Badge> : null}
            {s?.number != null ? (
              <Button
                small
                variant={highlight ? "primary" : "outline"}
                label={s.status === "written" ? "Continue check" : "Start"}
                onPress={() => router.push(`/check/${s.number}`)}
              />
            ) : null}
          </>
        )}
      </Row>
    </View>
  );
}

/** Topics waiting to become daily stories (shown once every open story is passed). */
export function Backlog({ track }: { track: StoryTrack }) {
  const ideas = useApi<StoryIdea[]>(paths.storyIdeas(track));
  const open = (ideas.data ?? []).filter((i) => !i.usedOn);
  if (open.length === 0) return null;
  return (
    <Collapsible title={`Backlog (${open.length})`}>
      <Small>Future story topics. A new one is picked only after every open story is passed.</Small>
      {open.map((i) => (
        <Body key={i.id}>{i.topic.replace(/^Frontend:\s*/, "")}</Body>
      ))}
    </Collapsible>
  );
}

type Similar = Extract<OwnHldResult, { status: "similar" }>["similar"];

/** Whether the own-design form can be sent (the API's own minimums). Exported for tests. */
export const ownHldReady = (title: string, text: string) => title.trim().length >= 3 && text.trim().length >= 300;

/** Log a design practised outside the daily lessons: Claude checks for duplicates, reviews it, then quizzes. */
export function OwnHldForm({ track }: { track: StoryTrack }) {
  const r = ROUND[track];
  const c = useColors();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [similar, setSimilar] = useState<Similar | null>(null);
  const { run, busy, error } = useAction();
  const length = text.trim().length;

  const send = async (force: boolean) => {
    if (!force) setSimilar(null);
    const res = await run((cl) => writes.submitOwnHld(cl, title.trim(), text.trim(), force, track));
    if (!res.ok) return;
    if (res.data.status === "similar") setSimilar(res.data.similar);
    else router.push(`/check/${res.data.number}`);
  };

  return (
    <Collapsible title={`Practised ${r.own} elsewhere? Log it for review`}>
      <Small>Include {r.bar}. Claude checks for duplicates, reviews at the SDE-2 bar, and quizzes you on it.</Small>
      <Input
        label="Title"
        value={title}
        onChangeText={(v) => {
          setTitle(v);
          setSimilar(null);
        }}
        placeholder={`e.g. ${r.titleExample}`}
        maxLength={150}
        editable={!busy}
      />
      <TextArea
        label={`Your ${r.design}`}
        value={text}
        onChangeText={setText}
        placeholder={`Your full ${r.design} (markdown is fine)…`}
        editable={!busy}
        style={{ minHeight: 200 }}
      />
      {similar ? (
        <View style={[styles.similar, { backgroundColor: c.warningBg }]}>
          <Text style={{ color: c.text, fontWeight: "600" }}>Something similar is already here:</Text>
          {similar.map((s) => (
            <Text key={`${s.where}-${s.number}-${s.title}`} style={{ color: c.text, fontSize: 14 }}>
              {"• "}
              {s.where === "story" && s.number ? (
                <Text style={{ color: c.primary }} onPress={() => router.push(`/check/${s.number}`)} accessibilityRole="link">
                  Story #{s.number} · {s.title}
                </Text>
              ) : (
                `Plan #${s.number ?? "?"} · ${s.title}`
              )}
              <Text style={{ color: c.muted }}> — {s.why}</Text>
            </Text>
          ))}
          <Button small variant="outline" label="Check mine anyway" disabled={busy} onPress={() => void send(true)} />
        </View>
      ) : null}
      <Button
        label={busy ? "Reviewing…" : "Review and start check"}
        loading={busy}
        disabled={!ownHldReady(title, text)}
        onPress={() => void send(false)}
      />
      <Small>{busy ? "About 30–60 seconds" : length < 300 ? `${length}/300 characters minimum` : "Closed book from here on"}</Small>
      <ErrorText>{error}</ErrorText>
    </Collapsible>
  );
}

const styles = StyleSheet.create({
  row: { gap: 6, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  similar: { borderRadius: radius.md, padding: space.md, gap: 6 },
});
