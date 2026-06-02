import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, test, vi } from "vitest";
import type { PublicUser } from "@todo/shared";

vi.mock("./useAuth.ts", () => ({ useSession: vi.fn() }));
import { useSession } from "./useAuth.ts";
import { RedirectIfAuthed } from "./RedirectIfAuthed.tsx";
import { RequireAuth } from "./RequireAuth.tsx";

const mockSession = useSession as unknown as ReturnType<typeof vi.fn>;
const user: PublicUser = { id: "u1", email: "sam@example.com" };

function renderAt(path: string, element: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={element} />
        <Route path="/login" element={<div>login page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

test("RequireAuth redirects to /login when there is no session", () => {
  mockSession.mockReturnValue({ data: null, isPending: false });
  renderAt("/", <RequireAuth><div>protected</div></RequireAuth>);
  expect(screen.getByText("login page")).toBeInTheDocument();
  expect(screen.queryByText("protected")).not.toBeInTheDocument();
});

test("RequireAuth renders the child when authenticated", () => {
  mockSession.mockReturnValue({ data: user, isPending: false });
  renderAt("/", <RequireAuth><div>protected</div></RequireAuth>);
  expect(screen.getByText("protected")).toBeInTheDocument();
});

test("RedirectIfAuthed sends an authenticated user to /", () => {
  mockSession.mockReturnValue({ data: user, isPending: false });
  render(
    <MemoryRouter initialEntries={["/login"]}>
      <Routes>
        <Route path="/login" element={<RedirectIfAuthed><div>login form</div></RedirectIfAuthed>} />
        <Route path="/" element={<div>home</div>} />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByText("home")).toBeInTheDocument();
});
