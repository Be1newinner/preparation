import type { Colors } from "@/theme";

/**
 * The HTML page a long document (a lesson, story or guide) is shown in, inside a WebView.
 *
 * Lessons use GitHub markdown, raw HTML for folded answers (<details>), KaTeX math and Mermaid
 * diagrams, like the web dashboard renders them. The page turns the markdown into HTML with
 * `marked`, cleans it with DOMPurify (so nothing in a document can run script), then draws math
 * and diagrams. The libraries come from jsDelivr at pinned versions with integrity hashes; if they
 * can't load (offline), the raw markdown is shown instead.
 *
 * Links never navigate the WebView: a tap is posted to the app ({ type: "link", href }), which
 * opens the right screen or the browser. The page also posts { type: "ready" } once drawn.
 */

const CDN = "https://cdn.jsdelivr.net/npm";

export const LIBS = {
  marked: { src: `${CDN}/marked@18.4.1/lib/marked.umd.js`, integrity: "sha384-SJ+I3dJg+sJEce9OVHQmvC9rdBsK1s2PWpTgyRszuNqNkiAqsN0HivO/4vjD7EE9" },
  purify: { src: `${CDN}/dompurify@3.5.1/dist/purify.min.js`, integrity: "sha384-0wW2WsM7JTc/TTsxe+kNSzU+dvZH64ADzDeTAofsegjyZ0zHFqR13c2PNlRYidAV" },
  katex: { src: `${CDN}/katex@0.19.1/dist/katex.min.js`, integrity: "sha384-a1WQdjRj162i159OYq041X6I4K8NenkrI09LlPmiHg0YOb7CR+wJOraXwK9abpnE" },
  katexCss: { src: `${CDN}/katex@0.19.1/dist/katex.min.css`, integrity: "sha384-WwGtaC6ywCHxA5cstpj/3+xIZvTez8dq2IcBQaXRkenHZ7FVVq1ZROtURwfbtTlG" },
  mermaid: { src: `${CDN}/mermaid@12.4.1/dist/mermaid.min.js`, integrity: "sha384-z0cuOi4jvuyyFKlaE/uufTDT1IuX+FasUgwIYWcQpTQbzihEruzZs4waB7YMxREO" },
} as const;

/**
 * Math rules, matching remark-math with singleDollarTextMath (the web dashboard's setting).
 * Block: $$…$$. Inline: $…$ on one line, with no space just inside the dollars and no digit right
 * after the closing one, so "costs $5 and $10" stays text.
 */
export const BLOCK_MATH = /^\$\$[ \t]*\n?([\s\S]+?)\n?[ \t]*\$\$[ \t]*(?:\n|$)/;
// No look-behind: older iOS WebViews (before 16.4) reject it and the whole page script would fail
export const INLINE_MATH = /^\$(?!\s)((?:\\.|[^\\$\n])*?(?:\\.|[^\\\s$]))\$(?!\d)/;

/** Mermaid's library is large: load it only when a document has a ```mermaid block. */
export const hasMermaid = (md: string) => /^\s*(```|~~~)\s*mermaid\b/m.test(md);
/** KaTeX only when something looks like math. */
export const hasMath = (md: string) => /\$[^$\s]/.test(md);

/** Escapes text for HTML. */
export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** JSON that is safe inside a <script> element. */
export const scriptJson = (value: unknown) =>
  JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

const script = (lib: { src: string; integrity: string }) =>
  `<script src="${lib.src}" integrity="${lib.integrity}" crossorigin="anonymous"></script>`;

export interface DocumentPageOptions {
  markdown: string;
  /** Trusted HTML the app builds itself (badges, check-in), shown above the document. */
  headerHtml?: string;
  /** Show the content as preformatted text (format "json"). */
  raw?: boolean;
  colors: Colors;
  dark: boolean;
}

export function buildDocumentHtml({ markdown, headerHtml = "", raw = false, colors: c, dark }: DocumentPageOptions): string {
  const math = !raw && hasMath(markdown);
  const mermaid = !raw && hasMermaid(markdown);
  const csp = [
    "default-src 'none'",
    `script-src 'unsafe-inline' ${CDN}/`,
    `style-src 'unsafe-inline' ${CDN}/`,
    `font-src ${CDN}/ data:`,
    "img-src https: data:",
  ].join("; ");

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${csp}">
${math ? `<link rel="stylesheet" href="${LIBS.katexCss.src}" integrity="${LIBS.katexCss.integrity}" crossorigin="anonymous">` : ""}
<style>
  :root { color-scheme: ${dark ? "dark" : "light"}; }
  html, body { margin: 0; background: ${c.background}; color: ${c.text}; }
  body { font: 16px/1.6 -apple-system, system-ui, Roboto, "Segoe UI", sans-serif; padding: 16px 16px 48px; overflow-wrap: anywhere; -webkit-text-size-adjust: 100%; }
  h1, h2, h3, h4 { line-height: 1.3; margin: 1.4em 0 0.5em; }
  h1 { font-size: 1.5em; } h2 { font-size: 1.3em; } h3 { font-size: 1.1em; }
  a { color: ${c.primary}; }
  p, ul, ol, blockquote, table, pre, details { margin: 0 0 0.9em; }
  ul, ol { padding-left: 1.4em; }
  li { margin: 0.2em 0; }
  code { font-family: ui-monospace, Menlo, monospace; font-size: 0.88em; background: ${c.subtle}; border-radius: 4px; padding: 0.1em 0.3em; }
  pre { background: ${c.subtle}; border-radius: 8px; padding: 12px; overflow-x: auto; }
  pre code { background: none; padding: 0; }
  blockquote { border-left: 3px solid ${c.border}; padding-left: 12px; color: ${c.muted}; }
  .tablewrap { overflow-x: auto; }
  table { border-collapse: collapse; font-size: 0.9em; }
  th, td { border: 1px solid ${c.border}; padding: 6px 8px; text-align: left; vertical-align: top; }
  hr { border: 0; border-top: 1px solid ${c.border}; margin: 1.5em 0; }
  img { max-width: 100%; height: auto; }
  details { border: 1px solid ${c.border}; border-radius: 8px; padding: 8px 12px; }
  summary { cursor: pointer; font-weight: 600; }
  .katex-display { overflow-x: auto; overflow-y: hidden; }
  .mermaid { overflow-x: auto; text-align: center; margin: 0 0 0.9em; }
  .header { margin-bottom: 16px; }
  .badges { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
  .badge { font-size: 12px; border-radius: 999px; padding: 2px 8px; background: ${c.neutralBg}; color: ${c.text}; }
  .badge.success { background: ${c.successBg}; color: ${c.success}; }
  .badge.warning { background: ${c.warningBg}; color: ${c.warning}; }
  .badge.danger { background: ${c.dangerBg}; color: ${c.danger}; }
  .card { border: 1px solid ${c.border}; background: ${c.card}; border-radius: 12px; padding: 12px 14px; margin-bottom: 16px; font-size: 14px; }
  .card h3 { margin: 0 0 8px; font-size: 15px; }
  .muted { color: ${c.muted}; }
  #fallback { white-space: pre-wrap; font-family: ui-monospace, Menlo, monospace; font-size: 13px; }
</style>
</head>
<body>
<div class="header">${headerHtml}</div>
<div id="content"></div>
${raw ? "" : script(LIBS.marked)}
${raw ? "" : script(LIBS.purify)}
${math ? script(LIBS.katex) : ""}
${mermaid ? script(LIBS.mermaid) : ""}
<script>
(function () {
  var SOURCE = ${scriptJson(markdown)};
  var RAW = ${raw ? "true" : "false"};
  var DARK = ${dark ? "true" : "false"};
  var BLOCK_MATH = new RegExp(${scriptJson(BLOCK_MATH.source)});
  var INLINE_MATH = new RegExp(${scriptJson(INLINE_MATH.source)});
  var post = function (msg) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(msg));
  };
  var content = document.getElementById("content");

  function showRaw() {
    var pre = document.createElement("pre");
    pre.id = "fallback";
    pre.textContent = SOURCE;
    content.innerHTML = "";
    content.appendChild(pre);
  }

  function slug(text) {
    return text.toLowerCase().replace(/[^\\p{L}\\p{N}\\s-]/gu, "").trim().replace(/\\s+/g, "-");
  }

  function render() {
    if (RAW || !window.marked || !window.DOMPurify) return showRaw();
    var marked = window.marked;
    var katex = window.katex;
    if (katex) {
      var tex = function (src, display) {
        try { return katex.renderToString(src, { displayMode: display, throwOnError: false, output: "htmlAndMathml" }); }
        catch (e) { return null; }
      };
      marked.use({
        extensions: [
          {
            name: "blockMath", level: "block",
            start: function (src) { var i = src.indexOf("$$"); return i < 0 ? undefined : i; },
            tokenizer: function (src) {
              var m = BLOCK_MATH.exec(src);
              if (m) return { type: "blockMath", raw: m[0], text: m[1].trim() };
            },
            renderer: function (t) { var h = tex(t.text, true); return h === null ? "<pre>" + t.raw + "</pre>" : "<div>" + h + "</div>"; }
          },
          {
            name: "inlineMath", level: "inline",
            start: function (src) { var i = src.indexOf("$"); return i < 0 ? undefined : i; },
            tokenizer: function (src) {
              var m = INLINE_MATH.exec(src);
              if (m) return { type: "inlineMath", raw: m[0], text: m[1] };
            },
            renderer: function (t) { var h = tex(t.text, false); return h === null ? t.raw : h; }
          }
        ]
      });
    }
    var html = marked.parse(SOURCE, { gfm: true, breaks: false, async: false });
    content.innerHTML = window.DOMPurify.sanitize(html, {
      ADD_TAGS: ["details", "summary"],
      ADD_ATTR: ["open"],
      FORBID_TAGS: ["style", "form", "input", "button", "iframe", "object", "embed"],
    });
    content.querySelectorAll("h1, h2, h3, h4").forEach(function (h) { if (!h.id) h.id = slug(h.textContent || ""); });
    content.querySelectorAll("table").forEach(function (t) {
      var wrap = document.createElement("div");
      wrap.className = "tablewrap";
      t.parentNode.insertBefore(wrap, t);
      wrap.appendChild(t);
    });
    var blocks = content.querySelectorAll("pre > code.language-mermaid");
    if (blocks.length && window.mermaid) {
      var nodes = [];
      blocks.forEach(function (code) {
        var div = document.createElement("div");
        div.className = "mermaid";
        div.textContent = code.textContent;
        code.parentNode.replaceWith(div);
        nodes.push(div);
      });
      try {
        window.mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: DARK ? "dark" : "default" });
        window.mermaid.run({ nodes: nodes, suppressErrors: true });
      } catch (e) { /* the diagram source stays visible */ }
    }
  }

  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a") : null;
    if (!a) return;
    e.preventDefault();
    var href = a.getAttribute("href") || "";
    if (href.charAt(0) === "#") {
      var target = document.getElementById(decodeURIComponent(href.slice(1)));
      if (target) target.scrollIntoView({ behavior: "smooth" });
      return;
    }
    post({ type: "link", href: href });
  }, true);

  try { render(); } catch (e) { showRaw(); }
  post({ type: "ready" });
})();
</script>
</body>
</html>`;
}

/** A badge for the header. */
export const badge = (text: string, tone: "success" | "warning" | "danger" | "neutral" = "neutral") =>
  `<span class="badge ${tone}">${escapeHtml(text)}</span>`;
