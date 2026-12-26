import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Shared building blocks for dashboard pages, on top of the shadcn primitives. */

export function PageHeader({ title, description }: { title: string; description?: ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="font-heading text-[2.15rem] leading-[1.1] font-medium tracking-[-0.015em]">{title}</h1>
      {description && <p className="mt-2 max-w-[68ch] text-[0.95rem] text-muted-foreground">{description}</p>}
    </div>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl tabular-nums">{value}</CardTitle>
      </CardHeader>
      {hint && <CardContent className="text-xs text-muted-foreground">{hint}</CardContent>}
    </Card>
  );
}

const tones = {
  success: "border-transparent bg-success/15 text-success",
  warning: "border-transparent bg-warning/15 text-warning",
  danger: "border-transparent bg-destructive/15 text-destructive",
  neutral: "",
};
export type Tone = keyof typeof tones;

export function StatusBadge({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <Badge variant={tone === "neutral" ? "secondary" : "outline"} className={cn(tones[tone], className)}>
      {children}
    </Badge>
  );
}

export const levelTone = (level: string): Tone => (level === "Easy" ? "success" : level === "Medium" ? "warning" : "danger");

/** Verdicts from trial logs: "Accepted, Interview-Ready" vs "Wrong Answer" etc. */
export const verdictTone = (verdict: string): Tone =>
  /interview-ready/i.test(verdict) ? "success" : /^accepted/i.test(verdict) ? "warning" : verdict ? "danger" : "neutral";

export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-7 w-48 rounded-lg" />
      <Skeleton className="h-4 w-72 rounded-md" />
      <Skeleton className="h-72 rounded-lg" />
    </div>
  );
}
