import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Task, TaskCreateInput } from "@todo/shared";
import { apiFetch } from "../../lib/api.ts";

const TASKS_KEY = ["tasks"] as const;

export function useTasks() {
  return useQuery<Task[]>({ queryKey: TASKS_KEY, queryFn: () => apiFetch<Task[]>("/tasks") });
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: TaskCreateInput) =>
      apiFetch<Task>("/tasks", { method: "POST", body: JSON.stringify(input) }),
    // onSettled (not onSuccess): reconcile the list to server truth even on error,
    // so a failed toggle/delete can't leave a stale "ghost" row. v1 has no optimistic
    // snapshot/rollback (UX-DR8 deferred); the error message is surfaced at the call site.
    onSettled: () => qc.invalidateQueries({ queryKey: TASKS_KEY }),
  });
}

export function useToggleTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, completed }: { id: string; completed: boolean }) =>
      apiFetch<Task>(`/tasks/${id}`, { method: "PATCH", body: JSON.stringify({ completed }) }),
    // onSettled (not onSuccess): reconcile the list to server truth even on error,
    // so a failed toggle/delete can't leave a stale "ghost" row. v1 has no optimistic
    // snapshot/rollback (UX-DR8 deferred); the error message is surfaced at the call site.
    onSettled: () => qc.invalidateQueries({ queryKey: TASKS_KEY }),
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiFetch<null>(`/tasks/${id}`, { method: "DELETE" }),
    // onSettled (not onSuccess): reconcile the list to server truth even on error,
    // so a failed toggle/delete can't leave a stale "ghost" row. v1 has no optimistic
    // snapshot/rollback (UX-DR8 deferred); the error message is surfaced at the call site.
    onSettled: () => qc.invalidateQueries({ queryKey: TASKS_KEY }),
  });
}
