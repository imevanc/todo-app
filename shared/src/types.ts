import type { z } from "zod";
import type {
  loginSchema,
  registerSchema,
  taskCreateSchema,
  taskUpdateSchema,
} from "./schemas.js";

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type TaskCreateInput = z.infer<typeof taskCreateSchema>;
export type TaskUpdateInput = z.infer<typeof taskUpdateSchema>;

/** Public user shape returned by the auth endpoints (never includes the hash). */
export interface PublicUser {
  id: string;
  email: string;
}

/** A task as returned by the API (camelCase, no userId). */
export interface Task {
  id: string;
  title: string;
  dueDate: string | null;
  completed: boolean;
  createdAt: string;
}
