"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";

const DAY = 86_400;

/** 1234567 → "1.2M" */
export function shortNumber(n: number): string {
  const units: [number, string][] = [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1e3, "K"]];
  for (const [v, u] of units) if (Math.abs(n) >= v) return `${trim(n / v)}${u}`;
  return trim(n);
}

/** 1500000 → "1.5 MB" (decimal units, as in interviews) */
export function shortBytes(n: number): string {
  const units: [number, string][] = [[1e15, "PB"], [1e12, "TB"], [1e9, "GB"], [1e6, "MB"], [1e3, "KB"]];
  for (const [v, u] of units) if (n >= v) return `${trim(n / v)} ${u}`;
  return `${trim(n)} B`;
}

function trim(n: number): string {
  if (n >= 100) return Math.round(n).toLocaleString("en-US");
  if (n >= 10) return n.toFixed(0);
  return n >= 1 ? n.toFixed(1).replace(/\.0$/, "") : n.toPrecision(2);
}

type Defaults = { writesPerDay: number; readWriteRatio: number; bytesPerItem: number };

interface Input {
  key: "writes" | "ratio" | "peak" | "size" | "years" | "replicas";
  label: string;
  hint: string;
  min: number;
  max: number;
  step: number;
  /** slider position → real value (log sliders use powers of ten) */
  toValue: (x: number) => number;
  fromValue: (v: number) => number;
  show: (v: number) => string;
}

const log = (min: number, max: number, step: number) => ({
  min,
  max,
  step,
  toValue: (x: number) => 10 ** x,
  fromValue: (v: number) => Math.log10(Math.max(v, 10 ** min)),
});
const linear = (min: number, max: number, step: number) => ({
  min,
  max,
  step,
  toValue: (x: number) => x,
  fromValue: (v: number) => v,
});

const INPUTS: Input[] = [
  { key: "writes", label: "Writes per day", hint: "new items created", ...log(3, 11, 0.05), show: (v) => `${shortNumber(v)}/day` },
  { key: "ratio", label: "Reads per write", hint: "read : write ratio", ...log(0, 3, 0.05), show: (v) => `${shortNumber(v)} : 1` },
  { key: "peak", label: "Peak ÷ average", hint: "busiest hour vs normal", ...linear(1, 10, 0.5), show: (v) => `${v}×` },
  { key: "size", label: "Size per item", hint: "bytes stored per write", ...log(1, 8, 0.05), show: shortBytes },
  { key: "years", label: "Keep for", hint: "retention", ...linear(1, 10, 1), show: (v) => `${v} yr` },
  { key: "replicas", label: "Copies", hint: "replication factor", ...linear(1, 5, 1), show: (v) => `${v}×` },
];

const start = (d: Defaults) => ({
  writes: d.writesPerDay,
  ratio: d.readWriteRatio,
  peak: 3,
  size: d.bytesPerItem,
  years: 5,
  replicas: 3,
});

/**
 * Back-of-envelope numbers as sliders: change the inputs and the QPS, storage and bandwidth
 * recompute. Starts from the guide's own numbers where it could read them.
 */
export function EstimationCalculator({ defaults }: { defaults: Defaults }) {
  const [v, setV] = useState(() => start(defaults));
  const writeQps = v.writes / DAY;
  const readQps = writeQps * v.ratio;
  const perDay = v.writes * v.size;
  const total = perDay * 365 * v.years * v.replicas;
  const egress = readQps * v.peak * v.size;

  const results = [
    { label: "Write QPS", value: `${shortNumber(writeQps)}/s`, sub: `peak ${shortNumber(writeQps * v.peak)}/s` },
    { label: "Read QPS", value: `${shortNumber(readQps)}/s`, sub: `peak ${shortNumber(readQps * v.peak)}/s` },
    { label: "New data per day", value: shortBytes(perDay), sub: "before copies" },
    { label: `Storage over ${v.years} yr`, value: shortBytes(total), sub: `with ${v.replicas} copies` },
    { label: "Read bandwidth at peak", value: `${shortBytes(egress)}/s`, sub: `${shortBytes(egress * 8).replace("B", "b")}its/s` },
  ];

  return (
    <div className="grid gap-6 rounded-xl border bg-card p-5 shadow-paper md:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
      <div className="flex flex-col gap-5">
        {INPUTS.map((input) => (
          <label key={input.key} className="grid gap-2">
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span>
                <span className="font-medium">{input.label}</span>{" "}
                <span className="text-muted-foreground">· {input.hint}</span>
              </span>
              <span className="font-mono text-[0.95rem] tabular-nums">{input.show(v[input.key])}</span>
            </span>
            <Slider
              aria-label={input.label}
              min={input.min}
              max={input.max}
              step={input.step}
              value={input.fromValue(v[input.key])}
              onValueChange={(x) => {
                const pos = Array.isArray(x) ? x[0] : x;
                const raw = input.toValue(pos);
                setV((prev) => ({ ...prev, [input.key]: input.step >= 1 ? Math.round(raw) : raw }));
              }}
            />
          </label>
        ))}
        <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>Rule of thumb: a day is about 10⁵ seconds (86,400).</span>
          <Button variant="ghost" size="sm" onClick={() => setV(start(defaults))}>
            <RotateCcw /> Guide&apos;s numbers
          </Button>
        </div>
      </div>
      <dl className="grid content-start gap-px overflow-hidden rounded-lg border bg-border">
        {results.map((r) => (
          <div key={r.label} className="bg-background px-4 py-3">
            <dt className="text-xs text-muted-foreground">{r.label}</dt>
            <dd className="font-heading text-2xl leading-tight font-medium tabular-nums">{r.value}</dd>
            <dd className="text-xs text-muted-foreground tabular-nums">{r.sub}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
