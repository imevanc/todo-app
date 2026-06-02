import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api.ts";

// On any 401 from the API, clear the cached session so the route guard redirects
// to /login (e.g. an expired cookie surfacing mid-session).
function clearAuthOn401(error: unknown): void {
  if (error instanceof ApiError && error.status === 401) {
    queryClient.setQueryData(["auth", "me"], null);
  }
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: clearAuthOn401 }),
  mutationCache: new MutationCache({ onError: clearAuthOn401 }),
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false },
  },
});
