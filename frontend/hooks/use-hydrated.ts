"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False on the server and during hydration, true afterwards.
 *
 * SWR here is backed by a localStorage cache (lib/swr.ts), so on the client's first render
 * `useSWR` can already return last session's data while the server rendered "no data yet".
 * Components that render SWR data into server-rendered markup use this to show the server's
 * version during hydration, then the cached data on the next render (no extra request).
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
