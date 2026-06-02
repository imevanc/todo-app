import { isOverdue } from "../../../lib/date.ts";

// Display-only due-date chip (v1: due date is set at creation only — FR3 editing
// is deferred, so this is not tappable). Overdue (incomplete + past-due) turns the
// text red AND carries a screen-reader label, so the state is never color alone.
export function DateChip({ dueDate, completed }: { dueDate: string; completed: boolean }) {
  const overdue = isOverdue(dueDate, completed);
  return (
    <span
      className={`rounded-sm bg-background px-2 py-0.5 text-sm ${
        overdue ? "text-overdue" : "text-muted"
      }`}
    >
      {overdue ? <span className="sr-only">Overdue, was due </span> : null}
      {dueDate}
    </span>
  );
}
