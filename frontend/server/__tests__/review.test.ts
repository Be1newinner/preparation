import { describe, expect, it } from "vitest";
import { addDays, nextState } from "@server/features/review/review.service";

describe("Leitner box moves", () => {
  it("moves up one box on ✅ and schedules by the new box", () => {
    expect(nextState(1, "correct", "2026-10-28")).toEqual({ box: 2, nextDue: "2026-10-31", retired: false });
    expect(nextState(4, "correct", "2026-10-28")).toEqual({ box: 5, nextDue: "2026-11-27", retired: false });
  });

  it("retires a card answered correctly in box 5", () => {
    expect(nextState(5, "correct", "2026-10-28")).toEqual({ box: 5, nextDue: null, retired: true });
  });

  it("sends 🟡 and ❌ back to box 1, due tomorrow", () => {
    expect(nextState(4, "partial", "2026-10-28")).toEqual({ box: 1, nextDue: "2026-10-29", retired: false });
    expect(nextState(3, "missed", "2026-10-31")).toEqual({ box: 1, nextDue: "2026-11-01", retired: false });
  });

  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2027-02-27", 2)).toBe("2027-03-01");
  });
});
