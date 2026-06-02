import { type FormEvent, type ReactNode, useState } from "react";

interface AuthFormProps {
  heading: string;
  submitLabel: string;
  onSubmit: (email: string, password: string) => void;
  error?: string | null;
  pending?: boolean;
  footer: ReactNode;
}

export function AuthForm({ heading, submitLabel, onSubmit, error, pending, footer }: AuthFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSubmit(email.trim(), password);
  }

  return (
    <div className="min-h-screen bg-background font-sans text-text">
      <div className="mx-auto flex max-w-[400px] flex-col gap-4 px-4 pt-24">
        <h1 className="text-center text-2xl font-semibold">{heading}</h1>
        <form className="flex flex-col gap-3" onSubmit={handleSubmit}>
          <label className="flex flex-col gap-1 text-sm text-muted">
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className="rounded-sm border border-border bg-surface px-3 py-2 text-base text-text"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-muted">
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              className="rounded-sm border border-border bg-surface px-3 py-2 text-base text-text"
            />
          </label>
          {error ? (
            <p role="alert" className="text-sm text-overdue">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-accent px-4 py-2 font-medium text-accent-contrast disabled:opacity-60"
          >
            {pending ? "…" : submitLabel}
          </button>
        </form>
        <p className="text-center text-sm text-muted">{footer}</p>
      </div>
    </div>
  );
}
