"use client";

/**
 * The Excalidraw canvas itself. Browser-only (it touches window at import), so board-editor.tsx
 * loads this file with next/dynamic and ssr: false.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Excalidraw, MainMenu, convertToExcalidrawElements, getSceneVersion, serializeAsJSON } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI, ExcalidrawInitialDataState, ExcalidrawProps } from "@excalidraw/excalidraw/types";
import "@excalidraw/excalidraw/index.css";
import type { Board, BoardScene } from "@/lib/boards-client";

export type CanvasChange = { scene: BoardScene; version: number };

/** Turns Mermaid into editable Excalidraw shapes (flowcharts fully; other kinds as an image). */
export async function mermaidToScene(code: string): Promise<BoardScene> {
  const { parseMermaidToExcalidraw } = await import("@excalidraw/mermaid-to-excalidraw");
  const { elements, files } = await parseMermaidToExcalidraw(code, { themeVariables: { fontSize: "18px" } });
  return {
    elements: convertToExcalidrawElements(elements, { regenerateIds: true }) as unknown[],
    files: (files ?? {}) as Record<string, unknown>,
  };
}

export default function BoardCanvas({
  board,
  theme,
  onChange,
  onReady,
}: {
  board: Board;
  theme: "light" | "dark";
  onChange: (change: CanvasChange) => void;
  /** Gives the parent a way to put more shapes on the board (e.g. "Load answer"). */
  onReady: (api: { addScene: (scene: BoardScene) => void }) => void;
}) {
  const [initial, setInitial] = useState<ExcalidrawInitialDataState | null>(null);
  const lastVersion = useRef<number | null>(null);

  // A "copy" board starts as its diagram, converted once and then saved like any edit
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let scene = board.scene;
      if (board.mode === "copy" && board.reference && (scene.elements?.length ?? 0) === 0) {
        try {
          scene = await mermaidToScene(board.reference);
        } catch {
          // Unsupported diagram: start blank; the reference panel still shows it
        }
      }
      if (cancelled) return;
      setInitial({
        elements: scene.elements as ExcalidrawInitialDataState["elements"],
        appState: { ...(scene.appState ?? {}), collaborators: new Map() } as ExcalidrawInitialDataState["appState"],
        files: (scene.files ?? {}) as ExcalidrawInitialDataState["files"],
        scrollToContent: true,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [board]);

  const menu = useMemo(
    () => (
      <MainMenu>
        <MainMenu.DefaultItems.SaveAsImage />
        <MainMenu.DefaultItems.Export />
        <MainMenu.DefaultItems.ClearCanvas />
        <MainMenu.Separator />
        <MainMenu.DefaultItems.ChangeCanvasBackground />
        <MainMenu.DefaultItems.Help />
      </MainMenu>
    ),
    []
  );

  // Fit the whole drawing in view once Excalidraw has mounted (initialData only centres it, at 100%)
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  useEffect(() => {
    api?.scrollToContent(undefined, { fitToContent: true });
  }, [api]);

  if (!initial) return <div className="size-full animate-pulse bg-muted" aria-label="Loading board" />;

  return (
    <Excalidraw
      initialData={initial}
      theme={theme}
      excalidrawAPI={(api) => {
        setApi(api);
        onReady({
          addScene: (scene) => {
            const current = api.getSceneElements();
            // Put the new shapes to the right of what's already drawn
            const right = current.reduce((max, el) => Math.max(max, el.x + el.width), 0);
            const added = (scene.elements as typeof current).map((el) => ({ ...el, x: el.x + (current.length ? right + 120 : 0) }));
            api.addFiles(Object.values(scene.files ?? {}) as Parameters<typeof api.addFiles>[0]);
            api.updateScene({ elements: [...current, ...added] });
            api.scrollToContent(added, { fitToContent: true });
          },
        });
      }}
      onChange={(elements, appState, files) => {
        // Fires on every scroll and pointer move too: only shape changes count as edits
        const version = getSceneVersion(elements) + Object.keys(files).length;
        if (lastVersion.current === null) {
          lastVersion.current = version;
          // A freshly converted copy board has unsaved shapes
          if (board.scene.elements.length === 0 && elements.length > 0) onChange({ scene: toScene(elements, appState, files), version });
          return;
        }
        if (version === lastVersion.current) return;
        lastVersion.current = version;
        onChange({ scene: toScene(elements, appState, files), version });
      }}
    >
      {menu}
    </Excalidraw>
  );
}

/** Excalidraw's own file format, minus what shouldn't be stored (collaborators, scroll, selection…). */
function toScene(...[elements, appState, files]: Parameters<NonNullable<ExcalidrawProps["onChange"]>>): BoardScene {
  const json = JSON.parse(serializeAsJSON(elements, appState, files, "local"));
  return { elements: json.elements, appState: json.appState, files: json.files };
}
