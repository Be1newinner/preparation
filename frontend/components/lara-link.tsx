"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { refreshPages } from "@/app/actions";
import { pageLabel } from "@/lib/page-label";
import { syncSwrVersions } from "@/lib/swr";

/**
 * Tells Lara (her own app, lara/) which page this is, and opens the pages she is asked for. Only the
 * tab used last keeps the connection: a browser allows six per site, so one in every tab would block the app.
 */
export function LaraLink() {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const latest = useRef({ pathname, router });
  const report = useRef(() => {});
  useEffect(() => {
    latest.current = { pathname, router };
    const later = setTimeout(() => report.current(), 400); // once the new page's heading is there
    return () => clearTimeout(later);
  }, [pathname, router]);

  useEffect(() => {
    const id = crypto.randomUUID();
    const tabs = new BroadcastChannel("prep-lara-link");
    let source: EventSource | null = null;
    const tell = () => {
      if (source?.readyState !== EventSource.OPEN) return;
      const { pathname } = latest.current;
      const body = JSON.stringify({ id, path: pathname.slice(0, 300), title: pageLabel(pathname)?.slice(0, 200) ?? null });
      void fetch("/api/v1/lara/page", { method: "POST", headers: { "Content-Type": "application/json" }, body }).catch(() => {});
    };
    const use = () => {
      if (document.hidden) return;
      tabs.postMessage("mine");
      if (source) return tell();
      source = new EventSource(`/api/v1/lara/events?id=${id}`);
      source.onopen = tell;
      source.onmessage = (m) => {
        const e = JSON.parse(m.data) as { type: "go"; href: string } | { type: "refresh" };
        if (e.type === "refresh") return void syncSwrVersions().then(refreshPages);
        latest.current.router.push(e.href);
        const desktop = window.electronAPI?.windowControls;
        if (desktop) desktop.show();
        else window.focus();
      };
    };
    const drop = () => {
      source?.close();
      source = null;
    };
    tabs.onmessage = drop;
    report.current = tell;
    use();
    window.addEventListener("focus", use);
    document.addEventListener("visibilitychange", use);
    return () => {
      window.removeEventListener("focus", use);
      document.removeEventListener("visibilitychange", use);
      drop();
      tabs.close();
    };
  }, []);
  return null;
}
