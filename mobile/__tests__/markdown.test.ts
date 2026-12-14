import { BLOCK_MATH, buildDocumentHtml, escapeHtml, hasMath, hasMermaid, INLINE_MATH, scriptJson } from "@/components/markdown/document-html";
import { decodeEntities, lex, stripTags } from "@/components/markdown/MarkdownText";
import { palettes } from "@/theme";

describe("math rules", () => {
  const inline = (s: string) => s.match(INLINE_MATH)?.[1] ?? null;
  it("matches inline math like the web dashboard", () => {
    expect(inline("$O(n \\log n)$ time")).toBe("O(n \\log n)");
    expect(inline("$x$")).toBe("x");
    expect(inline("$5 and $10")).toBeNull();
    expect(inline("$ x$")).toBeNull();
    expect(inline("$x $")).toBeNull();
    expect(inline("$a\nb$")).toBeNull();
    expect(inline("$2$3")).toBeNull();
  });
  it("matches block math", () => {
    expect("$$\na^2 + b^2\n$$\n".match(BLOCK_MATH)?.[1]).toBe("a^2 + b^2");
    expect("$$x$$".match(BLOCK_MATH)?.[1]).toBe("x");
  });
  it("loads the heavy libraries only when needed", () => {
    expect(hasMermaid("text\n```mermaid\ngraph TD\n```")).toBe(true);
    expect(hasMermaid("```js\nmermaid\n```")).toBe(false);
    expect(hasMath("costs $x$")).toBe(true);
    expect(hasMath("no dollars")).toBe(false);
  });
});

describe("escaping", () => {
  it("escapes HTML", () => {
    expect(escapeHtml(`<a href="x">'&'</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  });
  it("keeps JSON safe inside a script element", () => {
    const out = scriptJson({ md: "</script><script>alert(1)</script> " });
    expect(out).not.toContain("</script");
    expect(out).not.toContain(" ");
    expect(JSON.parse(out)).toEqual({ md: "</script><script>alert(1)</script> " });
  });
  it("puts a document's text only inside the JSON payload", () => {
    const html = buildDocumentHtml({ markdown: "</script><img src=x onerror=alert(1)>", colors: palettes.light, dark: false });
    expect(html).not.toContain("<img src=x");
    expect(html.match(/<\/script>/g)?.length).toBe((html.match(/<script/g) ?? []).length);
  });
});

describe("MarkdownText helpers", () => {
  it("strips tags and decodes entities", () => {
    expect(stripTags("<details><summary>Answer</summary>A &amp; B<br>C</details>")).toBe("Answer\nA & B\nC\n");
    expect(decodeEntities("&lt;b&gt; &unknown;")).toBe("<b> &unknown;");
  });
  it("lexes GitHub markdown", () => {
    expect(lex("| a |\n|---|\n| 1 |").map((t) => t.type)).toContain("table");
    expect(lex("- [ ] task")[0]?.type).toBe("list");
  });
});
