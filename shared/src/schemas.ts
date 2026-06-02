import { z } from "zod";

// Auth payload schemas — shared by the API (route validation) and the web client
// (form validation). Email is trimmed + lowercased so register/login normalize identically.
// Max lengths cap input before it reaches argon2 (CPU-DoS guard).
const email = z.string().trim().toLowerCase().pipe(z.string().email().max(254));

export const registerSchema = z.object({
  email,
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required.").max(128),
});

// Task payloads. v1 trim: due date is set at creation only (no amend — FR3 deferred),
// and the only mutable field is `completed`. dueDate is a "YYYY-MM-DD" string or null.
// `z.string().date()` (Zod 4) enforces a real calendar date in YYYY-MM-DD form —
// unlike a bare regex it rejects impossible dates (e.g. 2026-02-31, 2026-13-40)
// so bad input fails as a 400 here rather than slipping through to the Postgres
// `date` column and surfacing as a 500.
const dueDate = z.string().date("Due date must be a valid YYYY-MM-DD date.").nullish();

export const taskCreateSchema = z.object({
  title: z.string().trim().min(1, "Title is required.").max(280),
  dueDate,
});

export const taskUpdateSchema = z.object({
  completed: z.boolean(),
});
