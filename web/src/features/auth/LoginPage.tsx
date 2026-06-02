import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loginSchema } from "@todo/shared";
import { AuthForm } from "./AuthForm.tsx";
import { useLogin } from "./useAuth.ts";

export function LoginPage() {
  const navigate = useNavigate();
  const login = useLogin();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(email: string, password: string) {
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid input.");
      return;
    }
    setError(null);
    login.mutate(parsed.data, {
      onSuccess: () => navigate("/"),
      onError: (e) => setError(e instanceof Error ? e.message : "Login failed."),
    });
  }

  return (
    <AuthForm
      heading="Welcome back"
      submitLabel="Log in"
      onSubmit={onSubmit}
      error={error}
      pending={login.isPending}
      footer={
        <>
          No account?{" "}
          <Link to="/register" className="text-accent">
            Create one
          </Link>
        </>
      }
    />
  );
}
