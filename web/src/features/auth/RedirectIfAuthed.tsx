import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useSession } from "./useAuth.ts";

/** Keep logged-in users off the auth pages: redirect to / when a session exists. */
export function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { data: session, isPending } = useSession();
  if (isPending) return null;
  if (session) return <Navigate to="/" replace />;
  return <>{children}</>;
}
