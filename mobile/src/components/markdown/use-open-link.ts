import { useRouter, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback } from "react";
import { Linking } from "react-native";
import { useSession } from "@/auth/session";
import { resolveLink } from "@/lib/links";

/** Opens a link from markdown: an app screen, or the browser for anything else. */
export function useOpenLink(basePath?: string | null) {
  const router = useRouter();
  const { state } = useSession();
  const origin = state.status === "signedIn" ? state.origin : "";

  return useCallback(
    (href: string) => {
      const target = resolveLink(href, basePath, origin);
      if (target.type === "route") router.push(target.href as Href);
      else if (target.type === "external") {
        if (/^mailto:/i.test(target.url)) void Linking.openURL(target.url).catch(() => undefined);
        else void WebBrowser.openBrowserAsync(target.url).catch(() => undefined);
      }
    },
    [router, basePath, origin],
  );
}
