import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex flex-col items-start gap-3">
      <h1 className="text-2xl font-semibold tracking-tight">Not found</h1>
      <p className="text-sm text-muted-foreground">There&apos;s no problem, file or folder at this address.</p>
      <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/" />}>
        Back to overview
      </Button>
    </div>
  );
}
