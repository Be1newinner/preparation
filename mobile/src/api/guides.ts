import useSWR from "swr";
import type { ApiClient } from "@/api/client";
import { paths } from "@/api/endpoints";
import type { DesignKind, DocumentRow, DocumentWithContent } from "@/api/types";
import { useClient } from "@/auth/session";
import { guidesForKind, isAboutGuide, planNumberOf, type Guide } from "@/lib/design";
import { TRACK } from "@/lib/rounds";

/** At most this many documents are read at once, to go easy on the phone's connection. */
const PARALLEL = 4;

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/**
 * One round's study guides (frontend/components/design-pages.tsx guidesFor): a guide that opens
 * with "Plan #N" walks through that plan system, so each guide's start is read to find N.
 */
export async function loadGuides(client: ApiClient, kind: DesignKind): Promise<Guide[]> {
  const docs = await client.get<DocumentRow[]>(paths.documents(TRACK[kind].guideKind));
  return mapLimit(guidesForKind(kind, docs), PARALLEL, async (d) => {
    const about = isAboutGuide(kind, d);
    let head = "";
    if (!about) {
      const full = await client.get<DocumentWithContent>(paths.document(d.id)).catch(() => null);
      head = (full?.content ?? d.summary ?? "").slice(0, 800);
    }
    return { ...d, planNumber: planNumberOf(head), about };
  });
}

export function useGuides(kind: DesignKind) {
  const client = useClient();
  return useSWR<Guide[]>(client ? ["guides", kind] : null, () => loadGuides(client!, kind));
}
