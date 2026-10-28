"use client";

import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/** Shown when a page's data fetch fails, most often because the backend isn't running. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertTitle>Couldn&apos;t load this page</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-3">
        {/* In production Next hides server error messages, so also say the likely cause */}
        <span>{error.message || "The backend may not be running: start everything with `pnpm dev` at the repo root."}</span>
        <Button variant="outline" size="sm" onClick={reset}>
          Try again
        </Button>
      </AlertDescription>
    </Alert>
  );
}
