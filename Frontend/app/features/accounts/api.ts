import { api, type AccessRole, type Actor } from "@/shared/api";

export const listUsers = () => api<Actor[]>("/auth/users");
export const createResetLink = (userId: number) =>
  api<{ token: string; expiresAt: string }>("/auth/reset-links", "POST", {
    userId,
  });
export const createUser = (body: unknown) => api("/auth/users", "POST", body);
export const updateUser = (id: number, body: unknown) =>
  api("/auth/users/" + id, "PATCH", body);
export const deleteUser = (id: number) =>
  api("/auth/users/" + id, "DELETE");
export const listRoles = () => api<AccessRole[]>("/auth/roles");
export const createRole = (body: { label: string; permissions: string[] }) =>
  api("/auth/roles", "POST", body);
export const updateRole = (
  id: number,
  body: { label: string; permissions: string[] },
) => api("/auth/roles/" + id, "PATCH", body);
