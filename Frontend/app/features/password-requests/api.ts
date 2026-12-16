import { api } from "@/shared/api";

export type PasswordRequestStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled"
  | "completed"
  | "expired";

export type PasswordRequest = {
  id: number;
  userId: number;
  userEmail: string | null;
  reason: string;
  status: PasswordRequestStatus;
  createdAt: string;
  resolvedAt: string | null;
  resolvedByEmail: string | null;
  resolverNote: string | null;
  approvedUntil: string | null;
};

export const passwordRequestStatusLabels: Record<PasswordRequestStatus, string> = {
  pending: "În așteptare",
  approved: "Aprobată",
  rejected: "Respinsă",
  cancelled: "Anulată",
  completed: "Finalizată",
  expired: "Expirată",
};

/** Clasa `.status-*` existentă folosită pentru fiecare stare. */
export const passwordRequestStatusClass: Record<PasswordRequestStatus, string> = {
  pending: "status-no_show",
  approved: "status-confirmed",
  rejected: "status-cancelled",
  cancelled: "status-returned",
  completed: "status-active",
  expired: "status-returned",
};

// Cererile proprii
export const listMyPasswordRequests = () =>
  api<PasswordRequest[]>("/users/my-password-requests");
export const createPasswordRequest = (reason: string) =>
  api<{ id: number }>("/users/my-password-requests", "POST", { reason });
export const cancelPasswordRequest = (id: number) =>
  api("/users/my-password-requests/" + id, "PATCH", { action: "cancel" });
export const completePasswordRequest = (id: number, password: string) =>
  api("/users/my-password-requests/" + id, "PATCH", { action: "complete", password });

// Administrare (passwords.manage)
export const listPasswordRequests = () =>
  api<PasswordRequest[]>("/users/password-requests");
export const resolvePasswordRequest = (
  id: number,
  action: "approve" | "reject",
  note: string,
) => api("/users/password-requests/" + id, "PATCH", { action, note });
