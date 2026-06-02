import { describe, expect, test } from "vitest";
import { isOverdue, todayLocalISO } from "./date.ts";

describe("todayLocalISO", () => {
  test("formats a local date as zero-padded YYYY-MM-DD", () => {
    // Local-time constructor: 5 Jan 2026.
    expect(todayLocalISO(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(todayLocalISO(new Date(2026, 11, 31))).toBe("2026-12-31");
  });
});

describe("isOverdue", () => {
  const today = "2026-06-02";

  test("incomplete task due before today is overdue", () => {
    expect(isOverdue("2026-06-01", false, today)).toBe(true);
  });

  test("task due today is NOT overdue (whole-day boundary)", () => {
    expect(isOverdue("2026-06-02", false, today)).toBe(false);
  });

  test("task due in the future is not overdue", () => {
    expect(isOverdue("2026-06-03", false, today)).toBe(false);
  });

  test("completed task is never overdue, even if past due", () => {
    expect(isOverdue("2026-06-01", true, today)).toBe(false);
  });

  test("undated task is never overdue", () => {
    expect(isOverdue(null, false, today)).toBe(false);
  });
});
