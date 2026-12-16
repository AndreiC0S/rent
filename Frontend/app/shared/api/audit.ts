import { api } from "./client";

export type AuditLogEntry = {
  id: number;
  actorId: number | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
};

export const listAuditLog = (filter?: {
  entityType?: string;
  entityId?: string | number;
}) => {
  const params = new URLSearchParams();
  if (filter?.entityType) params.set("entityType", filter.entityType);
  if (filter?.entityId != null) params.set("entityId", String(filter.entityId));
  const q = params.toString();
  return api<AuditLogEntry[]>("/users/audit-log" + (q ? `?${q}` : ""));
};
