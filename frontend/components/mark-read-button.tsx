"use client";

import { useTransition } from "react";
import { BookCheck, Undo2 } from "lucide-react";
import { setLessonRead } from "@/app/actions";
import { Button } from "@/components/ui/button";

/** Toggles a lesson's read state; the page re-renders from the server once it's saved. */
export function MarkReadButton({
  id,
  read,
  size = "sm",
  variant,
}: {
  id: string;
  read: boolean;
  size?: "sm" | "default";
  variant?: "default" | "outline" | "ghost";
}) {
  const [pending, start] = useTransition();
  return (
    <Button
      size={size}
      variant={variant ?? (read ? "ghost" : "outline")}
      disabled={pending}
      onClick={() => start(() => setLessonRead(id, !read))}
    >
      {read ? <Undo2 data-icon="inline-start" /> : <BookCheck data-icon="inline-start" />}
      {pending ? "Saving…" : read ? "Mark unread" : "Mark as read"}
    </Button>
  );
}
