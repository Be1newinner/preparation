import { useLocalSearchParams } from "expo-router";
import { paths } from "@/api/endpoints";
import { DocumentScreen } from "@/components/DocumentScreen";

/** A document by its repo path (links between markdown files land here). */
export default function DocBySource() {
  const raw = useLocalSearchParams<{ path: string | string[] }>().path;
  const parts = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const path = parts.join("/");
  return <DocumentScreen path={path ? paths.bySource(path) : null} />;
}
