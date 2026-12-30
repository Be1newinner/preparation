"use client";

import { useEffect, useRef } from "react";
import type { VoiceState } from "@/lib/voice/engine";

const SIZE = 132;
const POINTS = 72;

/**
 * The live circle: its edge ripples with the student's voice while listening and with Claude's
 * while speaking. Thinking is a slow orbit; paused is still. Colours come from the theme.
 */
export function VoiceOrb({ state, level }: { state: VoiceState; level: () => number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = canvas.height = SIZE * ratio;
    g.scale(ratio, ratio);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const c = SIZE / 2;
    let smooth = 0;
    let frame = 0;
    const view = canvas.ownerDocument.defaultView ?? window; // the floating window draws at its own pace

    const blob = (radius: number, wobble: number, t: number, phase: number) => {
      g.beginPath();
      for (let i = 0; i <= POINTS; i++) {
        const a = (i / POINTS) * Math.PI * 2;
        const n = Math.sin(a * 3 + t * 1.9 + phase) + 0.6 * Math.sin(a * 5 - t * 2.7 + phase * 2) + 0.4 * Math.sin(a * 2 + t * 1.1);
        const r = radius + wobble * n;
        g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
      }
      g.closePath();
    };

    const draw = (now: number) => {
      const t = now / 1000;
      const css = getComputedStyle(canvas); // read each frame so a theme switch shows at once
      const ink = css.getPropertyValue("--primary");
      const marker = css.getPropertyValue("--highlight");
      const target = level();
      smooth += (target - smooth) * (target > smooth ? 0.45 : 0.12); // quick up, slow down
      const speaking = state === "speaking";
      const working = state === "starting" || state === "transcribing" || state === "thinking";
      const idle = calm || state === "paused" || state === "failed" ? 0 : 0.5 + 0.5 * Math.sin(t * 1.6);
      const wobble = calm ? 0 : smooth * 3.4 + idle * 0.5;
      const main = speaking ? marker : ink;

      g.clearRect(0, 0, SIZE, SIZE);
      g.globalAlpha = state === "paused" || state === "failed" ? 0.08 : 0.16;
      g.fillStyle = main;
      blob(36 + smooth * 19 + idle * 1.5, wobble * 1.3, t, 2);
      g.fill();
      g.globalAlpha = state === "paused" || state === "failed" ? 0.14 : 0.32;
      blob(34 + smooth * 11 + idle, wobble, t * 1.2, 0.7);
      g.fill();

      g.globalAlpha = state === "paused" || state === "failed" ? 0.45 : 1;
      const fill = g.createRadialGradient(c - 10, c - 13, 4, c, c, 36);
      fill.addColorStop(0, `color-mix(in oklch, ${main}, white 45%)`);
      fill.addColorStop(1, main);
      g.fillStyle = fill;
      blob(31 + smooth * 4, wobble * 0.35, t, 0);
      g.fill();

      if (working) {
        g.globalAlpha = 1;
        g.strokeStyle = marker;
        g.lineWidth = 3;
        g.lineCap = "round";
        g.beginPath();
        g.arc(c, c, 40, t * (calm ? 1 : 2.6), t * (calm ? 1 : 2.6) + 1.5);
        g.stroke();
      }
      g.globalAlpha = 1;
      frame = view.requestAnimationFrame(draw);
    };
    frame = view.requestAnimationFrame(draw);
    return () => view.cancelAnimationFrame(frame);
  }, [state, level]);

  return <canvas ref={canvasRef} style={{ width: SIZE, height: SIZE }} aria-hidden="true" />;
}
