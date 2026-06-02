// First-run / empty state (UX-DR4) — the empty state IS the onboarding. The
// AddTaskInput above remains the add affordance; this just invites the first task.
export function EmptyState() {
  return (
    <div className="flex flex-col items-center gap-2 py-12 text-center">
      <h2 className="text-2xl font-semibold text-text">Nothing here yet.</h2>
      <p className="text-muted">Add your first task and give it a deadline.</p>
    </div>
  );
}
