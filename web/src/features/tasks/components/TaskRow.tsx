import type { Task } from "@todo/shared";
import { useToast } from "../../../components/ToastContext.tsx";
import { useDeleteTask, useToggleTask } from "../useTasks.ts";
import { DateChip } from "./DateChip.tsx";

export function TaskRow({ task }: { task: Task }) {
  const toggle = useToggleTask();
  const del = useDeleteTask();
  const { showError } = useToast();

  // v1 failure UX (FR7-basic): a simple, non-blocking message — no optimistic
  // rollback (deferred, UX-DR8). onSettled in useTasks reconciles the list either way.
  const onError = () => showError("Couldn't save — try again.");

  return (
    <li className="flex min-h-[44px] items-center gap-3 rounded-md border border-border bg-surface px-3 py-2">
      <input
        type="checkbox"
        checked={task.completed}
        onChange={() => toggle.mutate({ id: task.id, completed: !task.completed }, { onError })}
        aria-label={`Mark "${task.title}" ${task.completed ? "incomplete" : "complete"}`}
        className="h-5 w-5 rounded-full accent-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      />
      <span className={`flex-1 ${task.completed ? "text-muted line-through" : "text-text"}`}>
        {task.title}
      </span>
      {task.dueDate ? <DateChip dueDate={task.dueDate} completed={task.completed} /> : null}
      <button
        type="button"
        onClick={() => del.mutate(task.id, { onError })}
        aria-label={`Delete "${task.title}"`}
        className="flex h-9 w-9 items-center justify-center rounded-md text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        ✕
      </button>
    </li>
  );
}
