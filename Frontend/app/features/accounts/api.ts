import { api, type AccessRole, type Actor } from "@/shared/api";

export const listUsers = () => api<Actor[]>("/users/accounts");
export const createResetLink = (userId: number) =>
  api<{ token: string; expiresAt: string }>(
    `/users/accounts/${userId}/reset-link`,
    "POST",
  );
export const createUser = (body: unknown) => api("/users/accounts", "POST", body);
export const updateUser = (id: number, body: unknown) =>
  api("/users/accounts/" + id, "PATCH", body);
export const deleteUser = (id: number) =>
  api("/users/accounts/" + id, "DELETE");
export const listRoles = () => api<AccessRole[]>("/users/roles");
export const createRole = (body: { label: string; permissions: string[] }) =>
  api("/users/roles", "POST", body);
export const updateRole = (
  id: number,
  body: { label: string; permissions: string[] },
) => api("/users/roles/" + id, "PATCH", body);
