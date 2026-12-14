import { useCallback, useEffect, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { ApiError, isAuthError, type ApiClient } from "@/api/client";
import { EXPIRED_NOTICE, useClient, useSession } from "@/auth/session";

/** One API read, cached by its path. `null` skips the request (e.g. while a parameter is missing). */
export function useApi<T>(path: string | null) {
  const client = useClient();
  return useSWR<T, ApiError>(client && path ? path : null, (p: string) => {
    if (!client) throw new ApiError("Signed out", 401, "auth");
    return client.get<T>(p);
  });
}

/** Re-fetches every read on screen (the web app's revalidatePath("/") after a write). */
export function useRefreshAll() {
  const { mutate } = useSWRConfig();
  // One argument only: SWR then revalidates every key and keeps the data that's on screen
  return useCallback(() => mutate(() => true), [mutate]);
}

export const messageOf = (e: unknown) =>
  e instanceof ApiError ? e.message : e instanceof Error ? e.message : "Something went wrong.";

/**
 * Runs one write at a time (a second tap while busy is ignored), refreshes the reads afterwards,
 * and turns a refused password into signing out.
 */
export function useAction() {
  const client = useClient();
  const { signOut } = useSession();
  const refreshAll = useRefreshAll();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(
    async <T>(fn: (c: ApiClient) => Promise<T>): Promise<{ ok: true; data: T } | { ok: false }> => {
      if (!client || busyRef.current) return { ok: false };
      busyRef.current = true;
      setBusy(true);
      setError(null);
      try {
        const data = await fn(client);
        void refreshAll();
        return { ok: true, data };
      } catch (e) {
        if (isAuthError(e)) void signOut(EXPIRED_NOTICE);
        else if (mounted.current) setError(messageOf(e));
        return { ok: false };
      } finally {
        busyRef.current = false;
        if (mounted.current) setBusy(false);
      }
    },
    [client, refreshAll, signOut],
  );

  const clearError = useCallback(() => setError(null), []);
  return { run, busy, error, clearError };
}
