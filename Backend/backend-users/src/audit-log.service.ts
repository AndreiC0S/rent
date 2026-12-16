import { ForbiddenException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import type { Request } from "express";
import { Repository } from "typeorm";
import { actor, type Permission } from "./domain";
import { ListAuditLogDto } from "./dto/list-audit-log.dto";
import { AuditLog } from "./entities/audit-log.entity";

/** Jurnalul de audit e scris de toate serviciile; aici doar se citește. */
@Injectable()
export class AuditLogService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly auditLogs: Repository<AuditLog>,
  ) {}

  async list(req: Request, query: ListAuditLogDto) {
    const requiredPermission: Permission =
      query.entityType === "booking"
        ? "bookings.view"
        : query.entityType === "client"
          ? "clients.view"
          : query.entityType === "maintenance" || query.entityType === "damage"
            ? "maintenance.view"
            : query.entityType === "car"
              ? "fleet.view"
              : "users.manage";
    if (!actor(req).permissions.includes(requiredPermission))
      throw new ForbiddenException("Permisiune insuficientă.");
    return this.auditLogs.find({
      where: {
        ...(query.entityType ? { entityType: query.entityType } : {}),
        ...(query.entityId ? { entityId: query.entityId } : {}),
      },
      order: { createdAt: "DESC" },
      take: 200,
    });
  }
}
