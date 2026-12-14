import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, useColorScheme, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { buildDocumentHtml } from "@/components/markdown/document-html";
import { useOpenLink } from "@/components/markdown/use-open-link";
import { useColors } from "@/theme";

/** The page's own address: nothing is loaded from it, it only gives the HTML an https origin. */
const BASE_URL = "https://prep-document.invalid/";

/**
 * A whole document (lesson, story, guide) in a WebView that fills the screen and scrolls itself.
 * See document-html.ts for how the markdown is drawn and kept safe.
 */
export function MarkdownDocument({
  markdown,
  headerHtml,
  basePath,
  raw,
}: {
  markdown: string;
  headerHtml?: string;
  basePath?: string | null;
  raw?: boolean;
}) {
  const colors = useColors();
  const dark = useColorScheme() === "dark";
  const openLink = useOpenLink(basePath);
  const [ready, setReady] = useState(false);
  const html = useMemo(
    () => buildDocumentHtml({ markdown, headerHtml, raw, colors, dark }),
    [markdown, headerHtml, raw, colors, dark],
  );

  // The spinner is only a hint: never leave it up if the page doesn't report in
  useEffect(() => {
    if (ready) return;
    const t = setTimeout(() => setReady(true), 15_000);
    return () => clearTimeout(t);
  }, [ready, html]);

  const onMessage = (e: WebViewMessageEvent) => {
    let msg: unknown;
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (!msg || typeof msg !== "object") return;
    const m = msg as { type?: unknown; href?: unknown };
    if (m.type === "ready") setReady(true);
    else if (m.type === "link" && typeof m.href === "string") openLink(m.href);
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <WebView
        originWhitelist={["https://*", "about:*"]}
        source={{ html, baseUrl: BASE_URL }}
        onMessage={onMessage}
        onLoadStart={() => setReady(false)}
        // Every link is handled by the page script; anything else trying to navigate is stopped
        onShouldStartLoadWithRequest={(req) => req.url === BASE_URL || req.url === "about:blank"}
        setSupportMultipleWindows={false}
        javaScriptCanOpenWindowsAutomatically={false}
        allowFileAccess={false}
        allowsLinkPreview={false}
        dataDetectorTypes="none"
        style={[styles.fill, { backgroundColor: colors.background }]}
      />
      {!ready && (
        <View style={styles.loading} pointerEvents="none">
          <ActivityIndicator color={colors.muted} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  loading: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
});
