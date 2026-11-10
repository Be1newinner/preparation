"use client";

import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import type { ClaudeAccounts } from "@/lib/api";
import { chooseClaudeAccount, loadClaudeAccounts } from "@/app/actions";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const NAMES: Record<ClaudeAccounts["current"], string> = { main: "Main", gsb: "GSB" };

/**
 * Which Claude subscription the dashboard runs on (Ask Claude and the graders). Two CLI logins
 * live on this machine; the choice is saved in the app and used from the next call on.
 */
export function ClaudeAccountMenu() {
  const [data, setData] = useState<ClaudeAccounts | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void loadClaudeAccounts().then(setData);
  }, []);

  if (!data) return null; // backend down: nothing to choose

  const choose = async (id: ClaudeAccounts["current"]) => {
    const before = data;
    setError(null);
    setData({ ...data, current: id }); // show the choice at once
    try {
      setData(await chooseClaudeAccount(id));
    } catch {
      setData(before);
      setError("Couldn't switch the account. Is the backend running?");
    }
  };

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        // A login may have changed since the page loaded
        if (open) void loadClaudeAccounts().then((d) => d && setData(d));
      }}
    >
      <DropdownMenuTrigger render={<Button variant="outline" size="sm" aria-label={`Claude account: ${NAMES[data.current]}. Change account`} />}>
        <UserRound data-icon="inline-start" /> {NAMES[data.current]}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <p className="px-1.5 py-1 text-xs font-medium text-muted-foreground">Claude account</p>
        <DropdownMenuRadioGroup value={data.current} onValueChange={(v) => void choose(v as ClaudeAccounts["current"])}>
          {data.accounts.map((a) => (
            <DropdownMenuRadioItem key={a.id} value={a.id} disabled={!a.email}>
              <span className="flex min-w-0 flex-col">
                <span>{NAMES[a.id]}</span>
                <span className="truncate text-xs text-muted-foreground">{a.email ?? "Not logged in"}</span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {error && <p className="px-1.5 py-1 text-xs text-destructive">{error}</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
