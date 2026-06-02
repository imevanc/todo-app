import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "./App.tsx";

afterEach(() => vi.unstubAllGlobals());

test("serves the login page at /login when unauthenticated", async () => {
  // /auth/me → 401 so the session resolves to "not logged in".
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(JSON.stringify({ error: "unauthorized", message: "no" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
    ),
  );

  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/login"]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );

  expect(await screen.findByText("Welcome back")).toBeInTheDocument();
});
