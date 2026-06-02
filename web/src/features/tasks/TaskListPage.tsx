import { useTheme } from "../../lib/theme.ts";
import { AddTaskInput } from "./components/AddTaskInput.tsx";
import { EmptyState } from "./components/EmptyState.tsx";
import { TaskRow } from "./components/TaskRow.tsx";
import { useTasks } from "./useTasks.ts";

// The authenticated home: add a task + the list. Deterministic ordering and the
// empty/overdue/completed visual states are Story 3.2 — here the list renders in
// the order the API returns.
export function TaskListPage() {
  const { theme, toggle } = useTheme();
  const { data: tasks, isPending, isError } = useTasks();

  return (
    <div className="min-h-screen bg-background font-sans text-text">
      <div className="mx-auto max-w-[640px] px-4">
        <header className="flex items-center justify-between py-4">
          <span className="text-base font-semibold">todo</span>
          <button
            type="button"
            onClick={toggle}
            aria-label="Toggle theme"
            className="rounded-md border border-border px-2 py-1 text-muted"
          >
            {theme === "dark" ? "☀" : "☾"}
          </button>
        </header>

        <main className="flex flex-col gap-4">
          <AddTaskInput />
          {isError ? (
            <p role="alert" className="text-sm text-overdue">
              Couldn't load your tasks. Please try again.
            </p>
          ) : isPending ? (
            <p className="text-muted">Loading…</p>
          ) : tasks && tasks.length > 0 ? (
            // Rendered in the order GET /tasks returns (deterministic server-side ordering).
            <>
              {tasks.every((task) => task.completed) ? (
                <p className="text-muted">All clear. Nice.</p>
              ) : null}
              <ul className="flex flex-col gap-2">
                {tasks.map((task) => (
                  <TaskRow key={task.id} task={task} />
                ))}
              </ul>
            </>
          ) : (
            <EmptyState />
          )}
        </main>
      </div>
    </div>
  );
}
