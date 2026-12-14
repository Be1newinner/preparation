import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { useApi } from "@/api/hooks";
import { paths } from "@/api/endpoints";
import type { DocumentRow, Kind } from "@/api/types";
import { Badge, Body, Card, EmptyState, ErrorText, QueryScreen, Row, Small } from "@/components/ui";
import { firstParam } from "@/lib/params";
import { space, useColors } from "@/theme";

/** One kind of document (web: /library/[kind]), newest first; stories in log order. */
export default function LibraryKind() {
  const kind = firstParam(useLocalSearchParams<{ kind: string }>().kind);
  const kinds = useApi<Kind[]>(paths.kinds);
  const meta = kind ? kinds.data?.find((k) => k.kind === kind) : undefined;
  // Ask for the list only once the kind is known: the API answers an unknown kind with a 400
  const docs = useApi<DocumentRow[]>(meta ? paths.documents(meta.kind) : null);
  const unknown = !kind || (kinds.data !== undefined && !meta);
  return (
    <>
      <Stack.Screen options={{ title: meta?.label ?? "Library" }} />
      {unknown ? (
        <View style={{ padding: space.lg }}>
          <ErrorText>There are no documents of that kind.</ErrorText>
        </View>
      ) : (
        <QueryScreen queries={[kinds, docs]}>
          {() => {
            const rows = kind === "story" ? [...docs.data!].sort((a, b) => (a.story?.number ?? 0) - (b.story?.number ?? 0)) : docs.data!;
            return (
              <>
                <Body muted>{rows.length} documents</Body>
                {rows.length === 0 ? (
                  <EmptyState>Nothing here yet.</EmptyState>
                ) : (
                  <Card style={{ paddingVertical: 0, gap: 0 }}>
                    {rows.map((d, i) => (
                      <DocRow key={d.id} d={d} first={i === 0} />
                    ))}
                  </Card>
                )}
              </>
            );
          }}
        </QueryScreen>
      )}
    </>
  );
}

function DocRow({ d, first }: { d: DocumentRow; first: boolean }) {
  const c = useColors();
  const router = useRouter();
  const s = d.story;
  return (
    <View style={[styles.row, !first && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: c.border }]}>
      <Text
        style={{ color: c.primary, fontSize: 15, fontWeight: "600" }}
        accessibilityRole="link"
        onPress={() => router.push(`/doc/${encodeURIComponent(d.id)}`)}
      >
        {s?.number != null ? <Text style={{ color: c.muted }}>#{s.number} </Text> : null}
        {d.title}
      </Text>
      <Row>
        <Small>{d.date ?? `updated ${d.updatedAt.slice(0, 10)}`}</Small>
        {s ? (
          <>
            {s.category ? <Small>{s.category}</Small> : null}
            {s.status === "passed" ? (
              <Badge tone="success">✅ passed</Badge>
            ) : s.status === "written" ? (
              <Badge tone="warning">✍️ written · check pending</Badge>
            ) : (
              <Badge tone="warning">⏳ skipped</Badge>
            )}
            <Small>shown {s.shownCount}×</Small>
          </>
        ) : null}
        {d.teamMeeting?.present ? <Small>Present: {d.teamMeeting.present}</Small> : null}
      </Row>
      {d.summary && !s ? (
        <Small>
          {d.summary.length > 160 ? `${d.summary.slice(0, 160)}…` : d.summary}
        </Small>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 4, paddingVertical: space.md },
});
