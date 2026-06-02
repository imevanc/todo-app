import { type FormEvent, useState } from "react";
import { taskCreateSchema } from "@todo/shared";
import { useCreateTask } from "../useTasks.ts";

export function AddTaskInput() {
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const create = useCreateTask();

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    // The submit button is disabled while pending, but Enter in the title input
    // still fires onSubmit — guard against a double-submit creating duplicate tasks.
    if (create.isPending) return;
    const parsed = taskCreateSchema.safeParse({ title, dueDate: dueDate || null });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid task.");
      return;
    }
    setError(null);
    create.mutate(parsed.data, {
      onSuccess: () => {
        setTitle("");
        setDueDate("");
      },
      onError: (err) => setError(err instanceof Error ? err.message : "Couldn't add task."),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <div className="flex items-center gap-2 rounded-sm border border-border bg-surface px-3 py-2">
        <span className="text-accent">+</span>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a task…"
          aria-label="Task title"
          className="flex-1 bg-transparent text-base text-text outline-none"
        />
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          aria-label="Due date"
          className="bg-transparent text-sm text-muted outline-none"
        />
        <button
          type="submit"
          disabled={create.isPending}
          className="rounded-md bg-accent px-3 py-1 text-sm font-medium text-accent-contrast disabled:opacity-60"
        >
          Add
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-overdue">
          {error}
        </p>
      ) : null}
    </form>
  );
}
