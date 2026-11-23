import { api, clearApiCache, type Actor } from "@/shared/api";

export const getMe = () => api<Actor>("/auth/me");
export const login = async (body: unknown) => {
  clearApiCache();
  return api<{ user: Actor }>("/auth/login", "POST", body);
};
export const register = (body: unknown) =>
  api("/auth/register", "POST", body);
export const logout = async () => {
  try {
    return await api("/auth/logout", "POST");
  } finally {
    clearApiCache();
  }
};
export const changePassword = (body: unknown) =>
  api("/auth/password", "PATCH", body);
export const resetPassword = (body: { token: string; password: string }) =>
  api("/auth/reset-password", "POST", body);
