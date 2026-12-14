import { Stack, type Href } from "expo-router";
import { useApi } from "@/api/hooks";
import { paths } from "@/api/endpoints";
import type { Kind } from "@/api/types";
import { Card, EmptyState, LinkRow, QueryScreen, Small } from "@/components/ui";
import { kindRoute } from "@/lib/document-header";
import { space } from "@/theme";

/** Every kind of document in the database (the web sidebar's Library section). */
export default function LibraryIndex() {
  const kinds = useApi<Kind[]>(paths.kinds);
  return (
    <>
      <Stack.Screen options={{ title: "Library" }} />
      <QueryScreen queries={[kinds]}>
        {() =>
          kinds.data!.length === 0 ? (
            <EmptyState>No documents yet.</EmptyState>
          ) : (
            <Card style={{ paddingVertical: space.xs }}>
              {kinds.data!.map((k) => (
                <LinkRow key={k.kind} href={kindRoute(k.kind) as Href} title={k.label} right={<Small>{k.count}</Small>} />
              ))}
            </Card>
          )
        }
      </QueryScreen>
    </>
  );
}
