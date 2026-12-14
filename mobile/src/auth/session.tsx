import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ApiError, createClient, type ApiClient } from "@/api/client";
import { paths } from "@/api/endpoints";
import { clearToken, loadSession, saveSession } from "@/auth/storage";
import { configuredSiteUrl, normalizeServerUrl } from "@/lib/server-url";

export type SessionState =
  | { status: "loading" }
  | { status: "signedOut"; origin: string | null; notice: string | null }
  | { status: "signedIn"; origin: string; client: ApiClient };

export type SignInResult = { ok: true } | { ok: false; error: string };

interface SessionValue {
  state: SessionState;
  signIn: (address: string, token: string) => Promise<SignInResult>;
  /** `notice` is shown on the sign-in screen, e.g. why the app signed out. */
  signOut: (notice?: string) => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

export const EXPIRED_NOTICE = "The password was not accepted. It may have been changed on Vercel: enter the new one.";

/**
 * Checks a password against the site before saving it: one light read through the same lock
 * (proxy.ts) every request goes through. Exported for tests.
 */
export async function verifyCredentials(
  address: string,
  token: string,
  fetchImpl?: typeof fetch,
): Promise<{ ok: true; origin: string; client: ApiClient } | { ok: false; error: string }> {
  const url = normalizeServerUrl(address);
  if (!url.ok) return url;
  const trimmed = token.trim();
  if (!trimmed) return { ok: false, error: "Enter your Prep password." };
  const client = createClient({ origin: url.origin, token: trimmed, fetch: fetchImpl });
  try {
    await client.get(paths.stats);
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status === 404) return { ok: false, error: "No Prep API at that address. Check the address." };
      return { ok: false, error: e.message };
    }
    return { ok: false, error: "Something went wrong. Try again." };
  }
  return { ok: true, origin: url.origin, client };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: "loading" });
  // Many screens can fail with 401 at once: sign out only once
  const signingOut = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const configured = configuredSiteUrl();
    const configuredResult = configured ? normalizeServerUrl(configured) : null;
    const configuredOrigin = configuredResult?.ok ? configuredResult.origin : null;

    loadSession()
      .then(async ({ origin, token }) => {
        if (cancelled) return;
        if (configuredOrigin && origin && origin !== configuredOrigin) {
          await clearToken().catch(() => undefined);
          if (!cancelled) setState({ status: "signedOut", origin: configuredOrigin, notice: null });
          return;
        }
        if (origin && token) {
          setState({ status: "signedIn", origin, client: createClient({ origin, token }) });
        } else {
          setState({ status: "signedOut", origin: configuredOrigin ?? origin, notice: null });
        }
      })
      .catch(() => {
        if (!cancelled) setState({ status: "signedOut", origin: configuredOrigin ?? null, notice: null });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (address: string, token: string): Promise<SignInResult> => {
    const checked = await verifyCredentials(address, token);
    if (!checked.ok) return checked;
    try {
      await saveSession(checked.origin, token.trim());
    } catch {
      return { ok: false, error: "Couldn't save the password on this phone." };
    }
    signingOut.current = false;
    setState({ status: "signedIn", origin: checked.origin, client: checked.client });
    return { ok: true };
  }, []);

  const signOut = useCallback(async (notice?: string) => {
    if (signingOut.current) return;
    signingOut.current = true;
    await clearToken().catch(() => undefined);
    setState((s) => ({
      status: "signedOut",
      origin: s.status === "signedIn" ? s.origin : s.status === "signedOut" ? s.origin : null,
      notice: notice ?? null,
    }));
  }, []);

  const value = useMemo(() => ({ state, signIn, signOut }), [state, signIn, signOut]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside <SessionProvider>");
  return value;
}

/**
 * The signed-in API client, or null while signed out. Screens can still render for a moment
 * after signing out (while the navigator swaps to the sign-in screen), so this never throws.
 */
export function useClient(): ApiClient | null {
  const { state } = useSession();
  return state.status === "signedIn" ? state.client : null;
}
