"use client";

import { useEffect } from "react";
import { SWRConfig } from "swr";
import { createPersistentSwrProvider, swrFetcher, syncSwrVersions } from "@/lib/swr";

/**
 * Provides a 1-week persistent SWR cache across the dashboard and checks `/api/v1/cache/versions`
 * on mount/focus/reconnect so only tags updated on the server invalidate and refetch.
 */
export function SwrProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    void syncSwrVersions();
    const sync = () => {
      if (!document.hidden) void syncSwrVersions();
    };
    window.addEventListener("focus", sync);
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("focus", sync);
      window.removeEventListener("online", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <SWRConfig
      value={{
        provider: createPersistentSwrProvider,
        fetcher: swrFetcher,
        revalidateIfStale: false,
        revalidateOnFocus: false,
        revalidateOnReconnect: false,
        dedupingInterval: 5000,
      }}
    >
      {children}
    </SWRConfig>
  );
}
