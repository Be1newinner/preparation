"use client";

import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

const ERROR_DIGEST_PREFIX = "PREP_ERR:";

interface ExposedError {
  message?: string;
  status?: number;
  stack?: string;
}

function parseDigest(digest?: string): ExposedError | null {
  if (!digest || !digest.startsWith(ERROR_DIGEST_PREFIX)) return null;
  try {
    return JSON.parse(digest.slice(ERROR_DIGEST_PREFIX.length)) as ExposedError;
  } catch {
    return null;
  }
}

/** Shown when a page's data fetch fails. Reveals full details in dev or after authenticated PREP_TOKEN login. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const exposed = parseDigest(error.digest);
  const message =
    exposed?.message ||
    error.message ||
    "The backend may not be running: start everything with `pnpm dev` at the repo root.";
  const stack = exposed?.stack || error.stack;

  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertTitle>
        Couldn&apos;t load this page{exposed?.status ? ` (HTTP ${exposed.status})` : ""}
      </AlertTitle>
      <AlertDescription className="flex w-full flex-col items-start gap-3">
        <span className="break-words whitespace-pre-wrap">{message}</span>
        {stack && (
          <details className="w-full rounded-md border border-destructive/30 bg-background/60 p-2 text-xs">
            <summary className="cursor-pointer font-medium">Error stack</summary>
            <pre className="mt-2 overflow-x-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed">
              {stack}
            </pre>
          </details>
        )}
        {!exposed && error.digest && (
          <span className="font-mono text-xs opacity-80">Digest: {error.digest}</span>
        )}
        <Button variant="outline" size="sm" onClick={reset}>
          Try again
        </Button>
      </AlertDescription>
    </Alert>
  );
}
