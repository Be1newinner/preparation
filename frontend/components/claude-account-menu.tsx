"use client";

import { useState } from "react";
import useSWR from "swr";
import { KeyRound, UserRound } from "lucide-react";
import type { ClaudeAccounts } from "@/lib/api";
import { chooseClaudeAccount, chooseClaudeMode, loadClaudeAccounts } from "@/app/actions";
import { invalidateSwrTags } from "@/lib/swr";
import { useHydrated } from "@/hooks/use-hydrated";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const NAMES: Record<ClaudeAccounts["current"], string> = { main: "Main", gsb: "GSB", tsd: "TSD" };

/**
 * The header's Claude settings. Mode: how the graders (HLD check, recall practice, own-HLD review)
 * reach Claude, the local Claude CLI (subscription login) or the Anthropic API key (billed per
 * token). The hosted app has no CLI, so it is always on the API key. In CLI mode it also picks
 * which of the CLI logins on this machine runs. The header button says "API key" whenever
 * the API is in use, so a billed call is never a surprise.
 */
export function ClaudeAccountMenu() {
  const { data, mutate } = useSWR<ClaudeAccounts | null>("claude:account", () => loadClaudeAccounts());
  const [error, setError] = useState<string | null>(null);
  const hydrated = useHydrated();

  // API down: nothing to choose. Also null while hydrating, to match the server (it has no cached data).
  if (!data || !hydrated) return null;

  const chooseAccount = async (id: ClaudeAccounts["current"]) => {
    const before = data;
    setError(null);
    void mutate({ ...data, current: id }, { revalidate: false }); // show the choice at once
    try {
      const saved = await chooseClaudeAccount(id);
      void mutate(saved, { revalidate: false });
      void invalidateSwrTags(["chat"]);
    } catch {
      void mutate(before, { revalidate: false });
      setError("Couldn't switch the account. Is the app running?");
    }
  };

  const chooseMode = async (mode: ClaudeAccounts["mode"]) => {
    const before = data;
    setError(null);
    void mutate({ ...data, mode }, { revalidate: false });
    const r = await chooseClaudeMode(mode);
    if ("data" in r) {
      void mutate(r.data, { revalidate: false });
      void invalidateSwrTags(["chat"]);
    } else {
      void mutate(before, { revalidate: false });
      setError(r.error);
    }
  };

  const api = data.mode === "api";
  const label = api ? "API key" : NAMES[data.current];

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        // A login or the key may have changed since the page loaded
        if (open) void mutate();
      }}
    >
      <DropdownMenuTrigger
        render={
          <Button
            variant={api ? "outline" : "ghost"}
            size="sm"
            aria-label={api ? "Claude: using the API key (billed per token). Change" : `Claude: CLI, ${NAMES[data.current]} account. Change`}
            className={api ? "border-amber-500/50 text-amber-700 dark:text-amber-400" : undefined}
          />
        }
      >
        {api ? <KeyRound data-icon="inline-start" aria-hidden="true" /> : <UserRound data-icon="inline-start" aria-hidden="true" />} {label}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <p className="px-1.5 py-1 text-xs font-medium text-muted-foreground">Graders reach Claude through</p>
        <DropdownMenuRadioGroup value={data.mode} onValueChange={(v) => void chooseMode(v as ClaudeAccounts["mode"])}>
          <DropdownMenuRadioItem value="cli" disabled={!data.available.cli}>
            <span className="flex min-w-0 flex-col">
              <span>Claude CLI</span>
              <span className="text-xs text-muted-foreground">
                {data.available.cli ? "Your subscription login on this machine" : data.hosted ? "Not on the hosted app" : "No Claude CLI found"}
              </span>
            </span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="api" disabled={!data.available.api}>
            <span className="flex min-w-0 flex-col">
              <span>API key</span>
              <span className="truncate text-xs text-muted-foreground">
                {data.available.api ? `Billed per token · ${data.model}` : "Set ANTHROPIC_API_KEY first"}
              </span>
            </span>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>

        {data.accounts.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <p className="px-1.5 py-1 text-xs font-medium text-muted-foreground">CLI account{api ? " (Ask Claude)" : ""}</p>
            <DropdownMenuRadioGroup value={data.current} onValueChange={(v) => void chooseAccount(v as ClaudeAccounts["current"])}>
              {data.accounts.map((a) => (
                <DropdownMenuRadioItem key={a.id} value={a.id} disabled={!a.email}>
                  <span className="flex min-w-0 flex-col">
                    <span>{NAMES[a.id]}</span>
                    <span className="truncate text-xs text-muted-foreground">{a.email ?? "Not logged in"}</span>
                  </span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </>
        )}

        <DropdownMenuSeparator />
        <p className="px-1.5 py-1 text-xs text-muted-foreground">
          {data.hosted ? "Ask Claude needs the CLI: it works only in the local app." : "Ask Claude always uses the CLI: it works in the repo."}
        </p>
        {error && <p className="px-1.5 py-1 text-xs text-destructive">{error}</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
