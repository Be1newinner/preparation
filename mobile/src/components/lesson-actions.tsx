import { View } from "react-native";
import { useAction } from "@/api/hooks";
import { writes } from "@/api/endpoints";
import type { LessonRow } from "@/api/types";
import { Button, ErrorText } from "@/components/ui";
import { todayIso } from "@/lib/dates";

/** Toggles a lesson's read state (web: MarkReadButton). */
export function MarkReadButton({ lesson }: { lesson: Pick<LessonRow, "id" | "readAt"> }) {
  const { run, busy, error } = useAction();
  const read = !!lesson.readAt;
  return (
    <View style={{ gap: 4 }}>
      <Button
        small
        variant={read ? "ghost" : "outline"}
        icon={read ? "arrow-undo-outline" : "checkmark-done-outline"}
        label={busy ? "Saving…" : read ? "Mark unread" : "Mark as read"}
        disabled={busy}
        onPress={() => void run((c) => writes.setLessonRead(c, lesson.id, read ? null : todayIso()))}
      />
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

export function NextProblemsButton({ lessonId }: { lessonId: string }) {
  const { run, busy, error } = useAction();
  return (
    <View style={{ gap: 4 }}>
      <Button
        small
        label={busy ? "Adding…" : "Next day's problems"}
        icon="arrow-forward"
        disabled={busy}
        onPress={() => void run((c) => writes.pullNextDayProblems(c, lessonId))}
      />
      <ErrorText>{error}</ErrorText>
    </View>
  );
}
