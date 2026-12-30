"use client";

import { Copy, Minus, RotateCw, Square, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

interface WindowControlsApi {
  minimize: () => void;
  toggleMaximize: () => void;
  close: () => void;
  forceReload: () => void;
  isMaximized: () => Promise<boolean>;
  onMaximizedChange: (callback: (maximized: boolean) => void) => () => void;
}

declare global {
  interface Window {
    electronAPI?: { isElectron: boolean; platform: string; windowControls?: WindowControlsApi; readClipboard?: () => Promise<string | null> };
  }
}

/**
 * Minimize / maximize-restore / close for the frameless Electron window (electron/main.cjs).
 * Renders nothing in a normal browser.
 */
const noSubscribe = () => () => {};

export function WindowControls() {
  // The bridge is fixed for the page's life; null on the server and in a normal browser
  const api = useSyncExternalStore(
    noSubscribe,
    () => window.electronAPI?.windowControls ?? null,
    () => null
  );
  const [maximized, setMaximized] = useState(false);

  useEffect(() => {
    if (!api) return;
    void api.isMaximized().then(setMaximized);
    return api.onMaximizedChange(setMaximized);
  }, [api]);

  if (!api) return null;

  return (
    <div className="-mr-2 ml-1 flex items-center border-l pl-1.5">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Force reload"
        title="Force reload (Ctrl+Shift+R)"
        onClick={() => api.forceReload()}
      >
        <RotateCw className="size-4" />
      </Button>
      <Button variant="ghost" size="icon" aria-label="Minimize" title="Minimize" onClick={() => api.minimize()}>
        <Minus className="size-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={maximized ? "Restore" : "Maximize"}
        title={maximized ? "Restore" : "Maximize"}
        onClick={() => api.toggleMaximize()}
      >
        {maximized ? <Copy className="size-3.5 -scale-x-100" /> : <Square className="size-3.5" />}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Close"
        title="Close"
        onClick={() => api.close()}
        className="hover:bg-destructive hover:text-white dark:hover:bg-destructive"
      >
        <X className="size-4" />
      </Button>
    </div>
  );
}
