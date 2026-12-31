/**
 * Expected time per problem, in minutes. These are the starting values for new rows (existing ones
 * got them in the problem_times migration); each row's `expectedMinutes` can then be changed.
 * DSA follows the tracker's rules: a clean solve in under 20 minutes, never past 30.
 */
export function expectedDsaMinutes(level: string): number {
  return level === "Easy" ? 15 : level === "Hard" ? 30 : 20;
}

export function expectedDesignMinutes(kind: string, track: string, tier?: string | null): number {
  if (kind !== "lld") return 45; // a system design round
  const [warmUp, normal, stretch] = track === "frontend" ? [30, 60, 90] : [45, 90, 120];
  return tier === "warm-up" ? warmUp : tier === "stretch" ? stretch : normal;
}

/** 45 → "45 min" · 90 → "1 h 30 min" · 120 → "2 h" */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ""}`;
}
