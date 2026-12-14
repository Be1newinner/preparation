import type { ReactNode } from "react";
import { AppState } from "react-native";
import { SWRConfig } from "swr";
import { ApiError, isAuthError } from "@/api/client";
import { EXPIRED_NOTICE, useSession } from "@/auth/session";

/** Don't retry what retrying can't fix: a wrong password, a blocked deployment, a 4xx. */
export function shouldRetry(e: unknown): boolean {
  if (!(e instanceof ApiError)) return true;
  if (e.kind === "auth" || e.kind === "protected") return false;
  return !(e.status >= 400 && e.status < 500);
}

/**
 * SWR for React Native: refresh when the app comes back to the foreground, a fresh cache per
 * sign-in (`cacheKey` changes), and sign out when the password stops working.
 */
export function SwrProvider({ cacheKey, children }: { cacheKey: string; children: ReactNode }) {
  const { signOut } = useSession();
  return (
    <SWRConfig
      key={cacheKey}
      value={{
        provider: () => new Map(),
        shouldRetryOnError: shouldRetry,
        errorRetryCount: 3,
        onError: (e) => {
          if (isAuthError(e)) void signOut(EXPIRED_NOTICE);
        },
        isVisible: () => AppState.currentState === "active",
        initFocus(callback) {
          let current: string | null | undefined = AppState.currentState;
          const sub = AppState.addEventListener("change", (next) => {
            if (current !== "active" && next === "active") callback();
            current = next;
          });
          return () => sub.remove();
        },
      }}
    >
      {children}
    </SWRConfig>
  );
}
