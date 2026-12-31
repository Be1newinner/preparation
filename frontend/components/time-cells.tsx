import { TableCell, TableHead } from "@/components/ui/table";
import { formatMinutes } from "@/lib/problem-time";
import { cn } from "@/lib/utils";

/** The two time columns shared by the DSA, LLD, HLD and frontend SD tables. */
export function TimeHeads() {
  return (
    <>
      <TableHead className="text-right">Expected</TableHead>
      <TableHead className="text-right" title="Your last successful solve">
        Time taken
      </TableHead>
    </>
  );
}

export function TimeCells({ p }: { p: { expectedMinutes: number; timeTakenMinutes: number | null } }) {
  const taken = p.timeTakenMinutes;
  return (
    <>
      <TableCell className="text-right whitespace-nowrap text-muted-foreground tabular-nums">{formatMinutes(p.expectedMinutes)}</TableCell>
      <TableCell className={cn("text-right whitespace-nowrap tabular-nums", taken === null ? "text-muted-foreground" : taken <= p.expectedMinutes ? "text-success" : "text-warning")}>
        {taken === null ? "—" : formatMinutes(taken)}
      </TableCell>
    </>
  );
}
