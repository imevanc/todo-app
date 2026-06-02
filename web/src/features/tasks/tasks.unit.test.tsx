import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { ReactNode } from "react";
import type { Task } from "@todo/shared";
import { ErrorToast } from "../../components/ErrorToast.tsx";
import { ToastProvider } from "../../components/ToastContext.tsx";
import { AddTaskInput } from "./components/AddTaskInput.tsx";
import { DateChip } from "./components/DateChip.tsx";
import { EmptyState } from "./components/EmptyState.tsx";
import { TaskRow } from "./components/TaskRow.tsx";

afterEach(() => vi.unstubAllGlobals());

// TaskRow/AddTaskInput use TanStack Query (mutations) and the toast context.
function wrap(ui: ReactNode) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>{ui}</ToastProvider>
    </QueryClientProvider>
  );
}

test("TaskRow renders title, due date, and an unchecked checkbox", () => {
  const task: Task = {
    id: "t1",
    title: "Buy milk",
    dueDate: "2026-06-10",
    completed: false,
    createdAt: "2026-06-02T00:00:00Z",
  };
  render(wrap(<ul><TaskRow task={task} /></ul>));
  expect(screen.getByText("Buy milk")).toBeInTheDocument();
  expect(screen.getByText("2026-06-10")).toBeInTheDocument();
  expect(screen.getByRole("checkbox")).not.toBeChecked();
});

test("AddTaskInput rejects an empty title client-side without calling the API", () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  render(wrap(<AddTaskInput />));
  fireEvent.click(screen.getByRole("button", { name: /add/i }));
  expect(screen.getByRole("alert")).toHaveTextContent(/title is required/i);
  expect(fetchMock).not.toHaveBeenCalled();
});

test("DateChip marks a past-due incomplete task overdue, with a non-color label", () => {
  render(<DateChip dueDate="2000-01-01" completed={false} />);
  expect(screen.getByText("2000-01-01")).toBeInTheDocument();
  // Overdue is conveyed by text too, never color alone (UX-DR9).
  expect(screen.getByText(/overdue, was due/i)).toBeInTheDocument();
});

test("DateChip does NOT mark a completed past-due task overdue", () => {
  render(<DateChip dueDate="2000-01-01" completed={true} />);
  expect(screen.getByText("2000-01-01")).toBeInTheDocument();
  expect(screen.queryByText(/overdue/i)).toBeNull();
});

test("EmptyState shows the first-run microcopy", () => {
  render(<EmptyState />);
  expect(screen.getByText("Nothing here yet.")).toBeInTheDocument();
  expect(screen.getByText(/add your first task and give it a deadline/i)).toBeInTheDocument();
});

test("ErrorToast shows the message and the close button invokes onClose", () => {
  const onClose = vi.fn();
  render(<ErrorToast message="Couldn't save — try again." onClose={onClose} />);
  expect(screen.getByText("Couldn't save — try again.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /dismiss/i }));
  expect(onClose).toHaveBeenCalledOnce();
});
