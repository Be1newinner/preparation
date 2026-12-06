"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Maximize, Minimize2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";

const MIN = 0.1;
const MAX = 8;
const STEP = 1.25; // one zoom click
const PAN = 120; // px per pan click / arrow key

type View = { x: number; y: number; s: number };

/**
 * Asks the browser for real full screen. Call it inside the click handler that opens the viewer:
 * browsers allow it only during a user gesture. If refused, the viewer still covers the window.
 */
export function enterFullScreen() {
  if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => {});
}

/**
 * A diagram on its own, full screen: zoom (buttons, wheel, + / -), pan (drag, arrow buttons,
 * arrow keys), fit (0), exit (Esc or the button). Covers the window; the opener also asks for the
 * browser's real full screen (enterFullScreen).
 */
export function DiagramViewer({ svg, title, onClose }: { svg: string; title?: string; onClose: () => void }) {
  const overlay = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const size = useRef({ w: 0, h: 0 });
  const touched = useRef(false); // once the user zooms or pans, a resize no longer re-fits
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, s: 1 });

  const fit = useCallback(() => {
    const box = stage.current?.getBoundingClientRect();
    const { w, h } = size.current;
    if (!box || !w || !h) return;
    const s = Math.min(MAX, Math.max(MIN, Math.min(box.width / w, box.height / h) * 0.92));
    setView({ s, x: (box.width - w * s) / 2, y: (box.height - h * s) / 2 });
  }, []);

  /** Zoom by `factor`, keeping the point (px, py) of the stage still; default: its centre. */
  const zoom = useCallback((factor: number, px?: number, py?: number) => {
    touched.current = true;
    const box = stage.current?.getBoundingClientRect();
    const cx = px ?? (box ? box.width / 2 : 0);
    const cy = py ?? (box ? box.height / 2 : 0);
    setView((v) => {
      const s = Math.min(MAX, Math.max(MIN, v.s * factor));
      const k = s / v.s;
      return { s, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k };
    });
  }, []);

  const pan = useCallback((dx: number, dy: number) => {
    touched.current = true;
    setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
  }, []);

  const close = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    onClose();
  }, [onClose]);

  // Draw the SVG at its natural size (Mermaid makes it fluid) and fit it to the screen
  useLayoutEffect(() => {
    const el = content.current?.querySelector("svg");
    if (!el) return;
    const vb = el.viewBox.baseVal;
    const w = vb?.width || el.getBoundingClientRect().width;
    const h = vb?.height || el.getBoundingClientRect().height;
    size.current = { w, h };
    el.setAttribute("width", String(w));
    el.setAttribute("height", String(h));
    el.style.maxWidth = "none";
    fit();
  }, [svg, fit]);

  // Leaving the browser's full screen (Esc, F11) closes the viewer too
  useEffect(() => {
    let entered = !!document.fullscreenElement;
    const onChange = () => {
      if (document.fullscreenElement) entered = true;
      else if (entered) onClose();
    };
    document.addEventListener("fullscreenchange", onChange);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    overlay.current?.focus();
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  // Re-fit when the stage changes size (entering full screen, rotating, resizing), until touched
  useEffect(() => {
    const node = stage.current;
    if (!node) return;
    const ro = new ResizeObserver(() => !touched.current && fit());
    ro.observe(node);
    return () => ro.disconnect();
  }, [fit]);

  // Wheel zooms around the cursor (needs a non-passive listener to stop the page scrolling)
  useEffect(() => {
    const node = stage.current;
    if (!node) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const box = node.getBoundingClientRect();
      zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - box.left, e.clientY - box.top);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [zoom]);

  function onKeyDown(e: React.KeyboardEvent) {
    const keys: Record<string, () => void> = {
      Escape: close,
      "+": () => zoom(STEP),
      "=": () => zoom(STEP),
      "-": () => zoom(1 / STEP),
      "0": () => {
        touched.current = false;
        fit();
      },
      ArrowLeft: () => pan(PAN, 0),
      ArrowRight: () => pan(-PAN, 0),
      ArrowUp: () => pan(0, PAN),
      ArrowDown: () => pan(0, -PAN),
    };
    const run = keys[e.key];
    if (run) {
      e.preventDefault();
      run();
    }
  }

  function onPointerDown(e: ReactPointerEvent) {
    if (e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onPointerMove(e: ReactPointerEvent) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    pan(e.clientX - d.x, e.clientY - d.y);
    drag.current = { ...d, x: e.clientX, y: e.clientY };
  }
  function onPointerUp(e: ReactPointerEvent) {
    if (drag.current?.id === e.pointerId) drag.current = null;
  }

  const tool = "size-8";
  return createPortal(
    <div
      ref={overlay}
      role="dialog"
      aria-modal="true"
      aria-label={title ? `${title}, full screen` : "Diagram, full screen"}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-[100] flex flex-col bg-background outline-none"
    >
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{title ?? "Diagram"}</span>
        <span className="hidden text-xs text-muted-foreground md:inline">Drag to pan · wheel or + / − to zoom · 0 to fit · Esc to exit</span>
        <Button variant="outline" size="sm" onClick={close}>
          <Minimize2 /> Exit full screen
        </Button>
      </div>

      <div
        ref={stage}
        className="relative min-h-0 flex-1 cursor-grab touch-none overflow-hidden select-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          zoom(STEP * STEP, e.clientX - box.left, e.clientY - box.top);
        }}
      >
        <div
          ref={content}
          className="absolute top-0 left-0 origin-top-left will-change-transform"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}
          // Mermaid output, rendered with securityLevel "strict" (sanitized)
          dangerouslySetInnerHTML={{ __html: svg }}
        />

        {/* Controls: zoom and fit on the right, a pan pad on the left */}
        <div
          className="absolute right-4 bottom-4 flex flex-col items-center gap-1 rounded-xl border bg-card/95 p-1 shadow-md"
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
        >
          <Button variant="ghost" size="icon" className={tool} onClick={() => zoom(STEP)} aria-label="Zoom in" title="Zoom in (+)">
            <ZoomIn />
          </Button>
          <span className="w-12 text-center text-xs tabular-nums text-muted-foreground" aria-live="polite">
            {Math.round(view.s * 100)}%
          </span>
          <Button variant="ghost" size="icon" className={tool} onClick={() => zoom(1 / STEP)} aria-label="Zoom out" title="Zoom out (−)">
            <ZoomOut />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={tool}
            onClick={() => {
              touched.current = false;
              fit();
            }}
            aria-label="Fit to screen"
            title="Fit to screen (0)"
          >
            <Maximize />
          </Button>
        </div>

        <div
          className="absolute bottom-4 left-4 grid grid-cols-3 gap-0.5 rounded-xl border bg-card/95 p-1 shadow-md"
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          aria-label="Pan"
          role="group"
        >
          <span />
          <Button variant="ghost" size="icon" className={tool} onClick={() => pan(0, PAN)} aria-label="Pan up" title="Pan up (↑)">
            <ArrowUp />
          </Button>
          <span />
          <Button variant="ghost" size="icon" className={tool} onClick={() => pan(PAN, 0)} aria-label="Pan left" title="Pan left (←)">
            <ArrowLeft />
          </Button>
          <span />
          <Button variant="ghost" size="icon" className={tool} onClick={() => pan(-PAN, 0)} aria-label="Pan right" title="Pan right (→)">
            <ArrowRight />
          </Button>
          <span />
          <Button variant="ghost" size="icon" className={tool} onClick={() => pan(0, -PAN)} aria-label="Pan down" title="Pan down (↓)">
            <ArrowDown />
          </Button>
          <span />
        </div>
      </div>
    </div>,
    document.body
  );
}
