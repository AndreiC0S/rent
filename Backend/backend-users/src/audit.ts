import type { Request } from "express";
import type { EntityManager } from "typeorm";
import { actor } from "./domain";
import { AuditLog } from "./entities/audit-log.entity";

export function writeAudit(
  manager: EntityManager,
  req: Request,
  action: string,
  entityType: string,
  entityId: string | number | null,
  details?: Record<string, unknown> | null,
) {
  const current = actor(req);
  return manager.save(
    manager.create(AuditLog, {
      actorId: current.id,
      actorEmail: current.email,
      action,
      entityType,
      entityId: entityId == null ? null : String(entityId),
      details: details ?? null,
    }),
  );
}
