import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { registerSchema } from "@todo/shared";
import { AuthForm } from "./AuthForm.tsx";
import { useRegister } from "./useAuth.ts";

export function RegisterPage() {
  const navigate = useNavigate();
  const register = useRegister();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(email: string, password: string) {
    const parsed = registerSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid input.");
      return;
    }
    setError(null);
    register.mutate(parsed.data, {
      onSuccess: () => navigate("/"),
      onError: (e) => setError(e instanceof Error ? e.message : "Registration failed."),
    });
  }

  return (
    <AuthForm
      heading="Create your account"
      submitLabel="Sign up"
      onSubmit={onSubmit}
      error={error}
      pending={register.isPending}
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="text-accent">
            Log in
          </Link>
        </>
      }
    />
  );
}
