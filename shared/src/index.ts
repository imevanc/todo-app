// @todo/shared — contracts shared by both `web` and `api`.

export const SHARED_PACKAGE = "@todo/shared" as const;

export { registerSchema, loginSchema, taskCreateSchema, taskUpdateSchema } from "./schemas.js";
export type {
  RegisterInput,
  LoginInput,
  TaskCreateInput,
  TaskUpdateInput,
  PublicUser,
  Task,
} from "./types.js";
