import { FreshnessPill } from "@/components/freshness-pill";
import { getRequestTagVersions } from "@/lib/api";

/**
 * Re-renders on every navigation (unlike the layout), so it can stamp each page with the cache
 * versions its data was read at. Pages render from the cache without waiting on the database;
 * the pill checks afterwards whether anything newer exists.
 */
export default async function Template({ children }: { children: React.ReactNode }) {
  const rendered = await getRequestTagVersions();
  return (
    <>
      {children}
      <FreshnessPill rendered={rendered} />
    </>
  );
}
