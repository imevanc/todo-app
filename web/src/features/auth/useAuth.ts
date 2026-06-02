import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { LoginInput, PublicUser, RegisterInput } from "@todo/shared";
import { ApiError, apiFetch } from "../../lib/api.ts";

const SESSION_KEY = ["auth", "me"] as const;

/** Current session — null when not logged in. */
export function useSession() {
  return useQuery<PublicUser | null>({
    queryKey: SESSION_KEY,
    queryFn: async () => {
      try {
        return await apiFetch<PublicUser>("/auth/me");
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null; // not authenticated
        throw err; // network/5xx etc. — surface it instead of masking as logged-out
      }
    },
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) =>
      apiFetch<PublicUser>("/auth/login", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: (user) => qc.setQueryData(SESSION_KEY, user),
  });
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RegisterInput) =>
      apiFetch<PublicUser>("/auth/register", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: (user) => qc.setQueryData(SESSION_KEY, user),
  });
}
