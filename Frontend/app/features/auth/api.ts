import {
  api,
  clearApiCache,
  invalidateApiCache,
  type Actor,
  type AuditLogEntry,
} from "@/shared/api";

export type AccountSession = {
  createdAt: string;
  expiresAt: string;
  userAgent: string | null;
  current: boolean;
};
export type AccountInfo = {
  user: Actor;
  roleLabel: string;
  lastPasswordChange: string | null;
  sessions: AccountSession[];
  activity: AuditLogEntry[];
};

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
export const resetPassword = (body: { token: string; password: string }) =>
  api("/auth/reset-password", "POST", body);
/** Pagina „Contul meu”: profil și activitate din backend-users, sesiuni din backend-auth. */
export const getAccount = async (): Promise<AccountInfo> => {
  invalidateApiCache("/users/account");
  invalidateApiCache("/auth/sessions");
  const [account, sessions] = await Promise.all([
    api<Omit<AccountInfo, "sessions">>("/users/account"),
    api<AccountSession[]>("/auth/sessions"),
  ]);
  return { ...account, sessions };
};
export const revokeOtherSessions = () =>
  api<{ ok: true; revoked: number }>("/auth/other-sessions", "DELETE");
