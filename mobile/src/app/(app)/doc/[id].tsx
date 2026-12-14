import { useLocalSearchParams } from "expo-router";
import { paths } from "@/api/endpoints";
import { DocumentScreen } from "@/components/DocumentScreen";
import { firstParam } from "@/lib/params";

export default function DocById() {
  const id = firstParam(useLocalSearchParams<{ id: string }>().id);
  return <DocumentScreen path={id ? paths.document(id) : null} />;
}
