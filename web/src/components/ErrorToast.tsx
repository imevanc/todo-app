// Non-blocking error toast (FR7-basic / NFR4): bottom of the viewport, soft shadow,
// auto-dismiss + manual close. role="alert" + aria-live="assertive" so errors are
// announced promptly. This is the simple v1 failure message — not the optimistic pattern.
export function ErrorToast({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed inset-x-0 bottom-4 mx-auto flex max-w-[640px] items-center justify-between gap-3 rounded-md border border-border bg-surface px-4 py-3 text-sm text-text shadow-lg"
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss"
        className="text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        ✕
      </button>
    </div>
  );
}
