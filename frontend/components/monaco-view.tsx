"use client";

/**
 * A read-only Monaco editor (the editor inside VS Code). Browser-only, so code-editor.tsx loads this
 * file with next/dynamic and ssr: false. Only the features a reader needs are registered.
 */
import { useEffect, useRef } from "react";
import * as monaco from "monaco-editor/editor";
import "monaco-editor/features/bracketMatching/register";
import "monaco-editor/features/clipboard/register";
import "monaco-editor/features/codicon/register";
import "monaco-editor/features/contextmenu/register";
import "monaco-editor/features/find/register";
import "monaco-editor/features/folding/register";
import "monaco-editor/features/gotoLine/register";
import "monaco-editor/features/links/register";
import "monaco-editor/features/quickCommand/register";
import "monaco-editor/features/readOnlyMessage/register";
import "monaco-editor/features/smartSelect/register";
import "monaco-editor/features/stickyScroll/register";
import "monaco-editor/features/wordHighlighter/register";
import "monaco-editor/languages/definitions/css/register";
import "monaco-editor/languages/definitions/javascript/register";
import "monaco-editor/languages/definitions/markdown/register";
import "monaco-editor/languages/definitions/python/register";
import "monaco-editor/languages/definitions/typescript/register";
import { resolveImport } from "@/lib/file-tree";
import type { SolutionFile } from "@/lib/api";

self.MonacoEnvironment = {
  getWorker: () => new Worker(new URL("../lib/monaco.worker.ts", import.meta.url), { type: "module" }),
};

const SCHEME = "solution";
const LANGUAGES: Record<string, string> = { ts: "typescript", tsx: "typescript", js: "javascript", py: "python", css: "css", json: "javascript", md: "markdown" };
const languageOf = (path: string) => LANGUAGES[path.split(".").pop() ?? ""] ?? "plaintext";
const uriOf = (path: string) => monaco.Uri.from({ scheme: SCHEME, path: `/${path}` });
const pathOf = (uri: monaco.Uri) => uri.path.slice(1);

/** Monaco only takes hex colours, so let the browser convert the dashboard's (oklch) tokens. */
function tokenHex(name: string): string {
  const context = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!;
  context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(name);
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
  return `#${[red, green, blue, alpha].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

/** VS Code's syntax colours on the dashboard's own surfaces, for the current light or dark mode. */
function applyDashboardTheme() {
  const background = tokenHex("--background");
  const raised = tokenHex("--popover");
  const border = tokenHex("--border");
  monaco.editor.defineTheme("dashboard", {
    base: document.documentElement.classList.contains("dark") ? "vs-dark" : "vs",
    inherit: true,
    rules: [],
    colors: {
      "editor.background": background,
      "editorGutter.background": background,
      "minimap.background": background,
      "editorStickyScroll.background": background,
      "editorStickyScrollHover.background": raised,
      "editorStickyScroll.border": border,
      "editorOverviewRuler.border": "#00000000",
      "editor.foreground": tokenHex("--foreground"),
      "editorLineNumber.foreground": tokenHex("--muted-foreground"),
      "editorLineNumber.activeForeground": tokenHex("--foreground"),
      "editor.lineHighlightBackground": tokenHex("--card"),
      "editor.lineHighlightBorder": "#00000000",
      "editorWidget.background": raised,
      "editorWidget.border": border,
      "menu.background": raised,
      "quickInput.background": raised,
      focusBorder: tokenHex("--ring"),
    },
  });
  monaco.editor.setTheme("dashboard");
}

/** Makes relative imports ctrl/cmd-clickable. */
const importLinks: monaco.languages.LinkProvider = {
  provideLinks(model) {
    if (model.uri.scheme !== SCHEME) return { links: [] };
    const matches = model.findMatches(String.raw`from "(\.[^"]+)"`, false, true, true, null, true);
    return {
      links: matches.map(({ range, matches: groups }) => ({
        range: new monaco.Range(range.startLineNumber, range.startColumn + 'from "'.length, range.endLineNumber, range.endColumn - 1),
        url: uriOf(resolveImport(pathOf(model.uri), groups![1])),
        tooltip: "Open file",
      })),
    };
  },
};

/** Makes Python imports of the solution's own modules clickable. The rest are Python's own. */
const pythonImportLinks: monaco.languages.LinkProvider = {
  provideLinks(model) {
    if (model.uri.scheme !== SCHEME) return { links: [] };
    const matches = model.findMatches(String.raw`^from (\w+) import`, false, true, true, null, true);
    return {
      links: matches.flatMap(({ range, matches: groups }) => {
        const moduleName = groups![1];
        const uri = [resolveImport(pathOf(model.uri), `./${moduleName}.py`), `shared/${moduleName}.py`]
          .map(uriOf)
          .find((candidate) => monaco.editor.getModel(candidate));
        if (!uri) return [];
        const start = range.startColumn + "from ".length;
        return [{ range: new monaco.Range(range.startLineNumber, start, range.startLineNumber, start + moduleName.length), url: uri, tooltip: "Open file" }];
      }),
    };
  },
};

export type MonacoViewProps = {
  files: SolutionFile[];
  path: string;
  onOpenFile: (path: string) => void;
  onCursorMove: (position: { line: number; column: number }) => void;
};

export default function MonacoView({ files, path, onOpenFile, onCursorMove }: MonacoViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const viewStates = useRef(new Map<string, monaco.editor.ICodeEditorViewState | null>());
  const callbacks = useRef({ onOpenFile, onCursorMove });

  useEffect(() => {
    callbacks.current = { onOpenFile, onCursorMove };
  }, [onOpenFile, onCursorMove]);

  useEffect(() => {
    const models = files.map((f) => monaco.editor.createModel(f.content, languageOf(f.path), uriOf(f.path)));
    const editor = monaco.editor.create(container.current!, {
      model: null,
      readOnly: true,
      domReadOnly: true,
      readOnlyMessage: { value: "Solutions are read-only." },
      automaticLayout: true,
      fontSize: 13,
      lineHeight: 20,
      fontFamily: "var(--font-geist-mono), ui-monospace, monospace",
      minimap: { enabled: true },
      scrollBeyondLastLine: false,
      stickyScroll: { enabled: true },
      padding: { top: 8 },
      ariaLabel: "Solution code, read-only",
    });
    editorRef.current = editor;
    const subscriptions = [
      editor.onDidChangeCursorPosition(({ position }) =>
        callbacks.current.onCursorMove({ line: position.lineNumber, column: position.column }),
      ),
      monaco.languages.registerLinkProvider("typescript", importLinks),
      monaco.languages.registerLinkProvider("python", pythonImportLinks),
      monaco.editor.registerLinkOpener({
        open(uri) {
          if (uri.scheme !== SCHEME) return false;
          callbacks.current.onOpenFile(pathOf(uri));
          return true;
        },
      }),
    ];
    return () => {
      for (const subscription of subscriptions) subscription.dispose();
      editor.dispose();
      for (const model of models) model.dispose();
      editorRef.current = null;
    };
  }, [files]);

  // Each file keeps its own scroll position and cursor, like VS Code tabs
  useEffect(() => {
    const editor = editorRef.current;
    const model = monaco.editor.getModel(uriOf(path));
    if (!editor || !model) return;
    const states = viewStates.current;
    editor.setModel(model);
    editor.restoreViewState(states.get(path) ?? null);
    const position = editor.getPosition();
    if (position) callbacks.current.onCursorMove({ line: position.lineNumber, column: position.column });
    return () => {
      if (editorRef.current === editor) states.set(path, editor.saveViewState());
    };
  }, [files, path]);

  // next-themes switches mode by changing the class on <html>
  useEffect(() => {
    applyDashboardTheme();
    const observer = new MutationObserver(applyDashboardTheme);
    observer.observe(document.documentElement, { attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  // Out of the flow: Monaco sets its own pixel width, which would stop the page from shrinking again
  return <div ref={container} className="absolute inset-0" />;
}
