import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useSession } from "./useAuth.ts";

/** Gate a protected route: redirect to /login when there is no session. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { data: session, isPending } = useSession();
  if (isPending) return null; // brief: avoid a flash before the session resolves
  if (!session) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
