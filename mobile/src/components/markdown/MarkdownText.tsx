import { Lexer, type Token, type Tokens } from "marked";
import { Fragment, useMemo, type ReactNode } from "react";
import { Platform, ScrollView, StyleSheet, Text, View, type TextStyle } from "react-native";
import { useOpenLink } from "@/components/markdown/use-open-link";
import { useColors, type Colors } from "@/theme";

/**
 * Short markdown (a recall cue, Claude's feedback, a mistake's rule) drawn with native Text,
 * so lists of them stay fast. Whole documents use MarkdownDocument instead. Math and diagrams
 * show as their source here; raw HTML shows as its text.
 */

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'", nbsp: " " };

/** Decodes the few HTML entities that turn up in markdown text. */
export const decodeEntities = (s: string) => s.replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (_, e: string) => ENTITIES[e] ?? _);

/** Text of an HTML fragment, without its tags (for <details>, <br> and the like). */
export const stripTags = (html: string) =>
  decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|summary|details|h\d)>/gi, "\n")
      .replace(/<[^>]*>/g, ""),
  ).replace(/\n{3,}/g, "\n\n");

export function lex(markdown: string): Token[] {
  try {
    return new Lexer({ gfm: true }).lex(markdown);
  } catch {
    return [{ type: "paragraph", raw: markdown, text: markdown, tokens: [{ type: "text", raw: markdown, text: markdown }] }];
  }
}

type Ctx = { c: Colors; base: number; onLink: (href: string) => void };

function inline(tokens: Token[] | undefined, ctx: Ctx, keyPrefix: string): ReactNode[] {
  if (!tokens) return [];
  return tokens.map((t, i) => {
    const key = `${keyPrefix}.${i}`;
    switch (t.type) {
      case "strong":
        return (
          <Text key={key} style={{ fontWeight: "700" }}>
            {inline((t as Tokens.Strong).tokens, ctx, key)}
          </Text>
        );
      case "em":
        return (
          <Text key={key} style={{ fontStyle: "italic" }}>
            {inline((t as Tokens.Em).tokens, ctx, key)}
          </Text>
        );
      case "del":
        return (
          <Text key={key} style={{ textDecorationLine: "line-through" }}>
            {inline((t as Tokens.Del).tokens, ctx, key)}
          </Text>
        );
      case "codespan":
        return (
          <Text key={key} style={[styles.code, { backgroundColor: ctx.c.subtle, fontSize: ctx.base - 1 }]}>
            {decodeEntities((t as Tokens.Codespan).text)}
          </Text>
        );
      case "br":
        return <Text key={key}>{"\n"}</Text>;
      case "link": {
        const l = t as Tokens.Link;
        return (
          <Text key={key} style={{ color: ctx.c.primary }} onPress={() => ctx.onLink(l.href)} accessibilityRole="link">
            {inline(l.tokens, ctx, key)}
          </Text>
        );
      }
      case "image": {
        const img = t as Tokens.Image;
        return <Text key={key}>{img.text ? `[${img.text}]` : ""}</Text>;
      }
      case "html":
        return <Text key={key}>{stripTags((t as Tokens.HTML).text)}</Text>;
      case "text":
      case "escape": {
        const tt = t as Tokens.Text;
        return tt.tokens?.length ? (
          <Fragment key={key}>{inline(tt.tokens, ctx, key)}</Fragment>
        ) : (
          <Text key={key}>{decodeEntities(tt.text)}</Text>
        );
      }
      default:
        return <Text key={key}>{"text" in t && typeof t.text === "string" ? decodeEntities(t.text) : ""}</Text>;
    }
  });
}

function blocks(tokens: Token[], ctx: Ctx, keyPrefix: string): ReactNode[] {
  const text: TextStyle = { color: ctx.c.text, fontSize: ctx.base, lineHeight: Math.round(ctx.base * 1.45) };
  return tokens.flatMap((t, i): ReactNode[] => {
    const key = `${keyPrefix}.${i}`;
    switch (t.type) {
      case "space":
      case "def":
        return [];
      case "heading": {
        const h = t as Tokens.Heading;
        const size = h.depth <= 1 ? ctx.base + 5 : h.depth === 2 ? ctx.base + 3 : ctx.base + 1;
        return [
          <Text key={key} style={[text, { fontSize: size, lineHeight: Math.round(size * 1.3), fontWeight: "700" }]}>
            {inline(h.tokens, ctx, key)}
          </Text>,
        ];
      }
      case "paragraph":
        return [
          <Text key={key} style={text}>
            {inline((t as Tokens.Paragraph).tokens, ctx, key)}
          </Text>,
        ];
      case "text": {
        const tt = t as Tokens.Text;
        return [
          <Text key={key} style={text}>
            {tt.tokens ? inline(tt.tokens, ctx, key) : decodeEntities(tt.text)}
          </Text>,
        ];
      }
      case "code": {
        const code = t as Tokens.Code;
        return [
          <ScrollView key={key} horizontal style={[styles.codeBlock, { backgroundColor: ctx.c.subtle }]}>
            <Text style={[styles.code, { color: ctx.c.text, fontSize: ctx.base - 2 }]}>{code.text}</Text>
          </ScrollView>,
        ];
      }
      case "blockquote":
        return [
          <View key={key} style={[styles.quote, { borderLeftColor: ctx.c.border }]}>
            {blocks((t as Tokens.Blockquote).tokens, { ...ctx, c: { ...ctx.c, text: ctx.c.muted } }, key)}
          </View>,
        ];
      case "list": {
        const list = t as Tokens.List;
        const start = typeof list.start === "number" ? list.start : 1;
        return [
          <View key={key} style={styles.list}>
            {list.items.map((item, j) => (
              <View key={`${key}.${j}`} style={styles.item}>
                <Text style={[text, styles.bullet]}>
                  {item.task ? (item.checked ? "☑" : "☐") : list.ordered ? `${start + j}.` : "•"}
                </Text>
                <View style={styles.itemBody}>{blocks(item.tokens, ctx, `${key}.${j}`)}</View>
              </View>
            ))}
          </View>,
        ];
      }
      case "table": {
        const table = t as Tokens.Table;
        const cell = (c: Tokens.TableCell, k: string, header: boolean) => (
          <View key={k} style={[styles.cell, { borderColor: ctx.c.border }]}>
            <Text style={[text, { fontSize: ctx.base - 1 }, header && { fontWeight: "700" }]}>{inline(c.tokens, ctx, k)}</Text>
          </View>
        );
        return [
          <ScrollView key={key} horizontal>
            <View>
              <View style={styles.row}>{table.header.map((h, j) => cell(h, `${key}.h${j}`, true))}</View>
              {table.rows.map((row, r) => (
                <View key={`${key}.r${r}`} style={styles.row}>
                  {row.map((c, j) => cell(c, `${key}.r${r}.${j}`, false))}
                </View>
              ))}
            </View>
          </ScrollView>,
        ];
      }
      case "hr":
        return [<View key={key} style={[styles.hr, { backgroundColor: ctx.c.border }]} />];
      case "html": {
        const body = stripTags((t as Tokens.HTML).text).trim();
        return body ? [<Text key={key} style={text}>{body}</Text>] : [];
      }
      default:
        return "raw" in t && typeof t.raw === "string" && t.raw.trim()
          ? [<Text key={key} style={text}>{t.raw.trim()}</Text>]
          : [];
    }
  });
}

export function MarkdownText({
  children,
  basePath,
  size = 15,
  color,
}: {
  children: string | null | undefined;
  basePath?: string | null;
  size?: number;
  /** Overrides the text colour (e.g. muted for secondary text). */
  color?: string;
}) {
  const colors = useColors();
  const onLink = useOpenLink(basePath);
  const tokens = useMemo(() => lex(children ?? ""), [children]);
  const ctx: Ctx = { c: color ? { ...colors, text: color } : colors, base: size, onLink };
  return <View style={styles.root}>{blocks(tokens, ctx, "md")}</View>;
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  code: { fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }) },
  codeBlock: { borderRadius: 8, padding: 10 },
  quote: { borderLeftWidth: 3, paddingLeft: 10, gap: 6 },
  list: { gap: 4 },
  item: { flexDirection: "row", gap: 6 },
  bullet: { minWidth: 16 },
  itemBody: { flex: 1, gap: 4 },
  row: { flexDirection: "row" },
  cell: { borderWidth: StyleSheet.hairlineWidth, padding: 6, width: 140 },
  hr: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
});
