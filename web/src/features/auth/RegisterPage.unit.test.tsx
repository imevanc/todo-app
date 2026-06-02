import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";
import { RegisterPage } from "./RegisterPage.tsx";

afterEach(() => vi.unstubAllGlobals());

test("rejects a short password client-side without calling the API", () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);

  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

  fireEvent.change(screen.getByLabelText(/email/i), { target: { value: "sam@example.com" } });
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: "short" } });
  fireEvent.click(screen.getByRole("button", { name: /sign up/i }));

  expect(screen.getByRole("alert")).toHaveTextContent(/at least 8/i);
  expect(fetchMock).not.toHaveBeenCalled();
});
