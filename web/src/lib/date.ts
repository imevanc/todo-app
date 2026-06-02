/** Today's date in the user's LOCAL timezone as "YYYY-MM-DD".
 *  Built from local getters (not toISOString(), which is UTC and would flip the
 *  day near midnight for users behind/ahead of UTC). */
export function todayLocalISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * A task is overdue when it is incomplete and its due date is strictly before
 * today (local timezone, whole-calendar-day boundary). A task due *today* is not
 * overdue until the next day; completed and undated tasks are never overdue.
 *
 * `dueDate` and `today` are both "YYYY-MM-DD", so a lexical `<` compares calendar
 * days correctly. `today` is injectable to keep tests deterministic.
 */
export function isOverdue(
  dueDate: string | null,
  completed: boolean,
  today: string = todayLocalISO(),
): boolean {
  if (completed || dueDate == null) return false;
  return dueDate < today;
}
