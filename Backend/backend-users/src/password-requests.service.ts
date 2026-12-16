import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import type { Request } from "express";
import { DataSource, EntityManager, In, LessThan, Repository } from "typeorm";
import { revokeAllSessions } from "./auth-client";
import { actor } from "./domain";
import { CreatePasswordRequestDto } from "./dto/create-password-request.dto";
import { ResolvePasswordRequestDto } from "./dto/resolve-password-request.dto";
import { UpdateOwnPasswordRequestDto } from "./dto/update-own-password-request.dto";
import { AuditLog } from "./entities/audit-log.entity";
import { PasswordChangeRequest } from "./entities/password-change-request.entity";
import { User } from "./entities/user.entity";
import { passwordHash } from "./passwords";

/** Cât timp are utilizatorul la dispoziție să seteze parola după aprobare. */
const APPROVAL_WINDOW_MS = 24 * 3600000;

@Injectable()
export class PasswordRequestsService {
  constructor(
    @InjectRepository(PasswordChangeRequest)
    private readonly requests: Repository<PasswordChangeRequest>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  private audit(
    manager: EntityManager,
    req: Request,
    action: string,
    userId: number,
    details: Record<string, unknown>,
  ) {
    const current = actor(req);
    return manager.save(
      manager.create(AuditLog, {
        actorId: current.id,
        actorEmail: current.email,
        action,
        entityType: "user",
        entityId: String(userId),
        details,
      }),
    );
  }

  /** Aprobările nefolosite la timp devin `expired`. */
  private async expireStale() {
    await this.requests.update(
      { status: "approved", approvedUntil: LessThan(Date.now()) },
      { status: "expired" },
    );
  }

  private view(request: PasswordChangeRequest, email?: string) {
    return {
      id: request.id,
      userId: request.userId,
      userEmail: email ?? null,
      reason: request.reason,
      status: request.status,
      createdAt: request.createdAt,
      resolvedAt: request.resolvedAt,
      resolvedByEmail: request.resolvedByEmail,
      resolverNote: request.resolverNote,
      approvedUntil: request.approvedUntil
        ? new Date(Number(request.approvedUntil)).toISOString()
        : null,
    };
  }

  async listOwn(req: Request) {
    await this.expireStale();
    const rows = await this.requests.find({
      where: { userId: actor(req).id },
      order: { createdAt: "DESC", id: "DESC" },
      take: 10,
    });
    return rows.map((row) => this.view(row));
  }

  /** Toate cererile în așteptare plus cele mai recente 50 rezolvate, pentru administratori. */
  async listAll() {
    await this.expireStale();
    const pending = await this.requests.find({
      where: { status: "pending" },
      order: { createdAt: "ASC" },
    });
    const resolved = await this.requests.find({
      where: { status: In(["approved", "rejected", "cancelled", "completed", "expired"]) },
      order: { createdAt: "DESC", id: "DESC" },
      take: 50,
    });
    const rows = [...pending, ...resolved];
    const ids = [...new Set(rows.map((row) => row.userId))];
    const emails = new Map(
      (ids.length ? await this.users.findBy({ id: In(ids) }) : []).map((u) => [
        u.id,
        u.email,
      ]),
    );
    return rows.map((row) =>
      this.view(row, emails.get(row.userId) ?? "Cont șters"),
    );
  }

  async create(req: Request, dto: CreatePasswordRequestDto) {
    const userId = actor(req).id;
    await this.expireStale();
    return this.dataSource.transaction(async (manager) => {
      // Blocăm rândul utilizatorului ca două cereri simultane să nu treacă ambele de verificare.
      await manager.findOne(User, {
        where: { id: userId },
        lock: { mode: "pessimistic_write" },
      });
      const open = await manager.findOne(PasswordChangeRequest, {
        where: { userId, status: In(["pending", "approved"]) },
      });
      if (open)
        throw new ConflictException("Ai deja o cerere de schimbare a parolei în curs.");
      const saved = await manager.save(
        manager.create(PasswordChangeRequest, {
          userId,
          reason: dto.reason,
          status: "pending",
        }),
      );
      await this.audit(manager, req, "password_request.create", userId, {
        reason: dto.reason,
      });
      return { id: saved.id };
    });
  }

  async resolve(req: Request, id: number, dto: ResolvePasswordRequestDto) {
    const current = actor(req);
    return this.dataSource.transaction(async (manager) => {
      const request = await manager.findOne(PasswordChangeRequest, {
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!request) throw new NotFoundException("Cerere inexistentă.");
      if (request.status !== "pending")
        throw new ConflictException("Cererea a fost deja procesată.");
      if (request.userId === current.id && current.role !== "master")
        throw new ForbiddenException("Nu îți poți aproba propria cerere.");
      const note = dto.note?.trim() || null;
      request.status = dto.action === "approve" ? "approved" : "rejected";
      request.resolvedAt = new Date();
      request.resolvedById = current.id;
      request.resolvedByEmail = current.email;
      request.resolverNote = note;
      request.approvedUntil =
        dto.action === "approve" ? Date.now() + APPROVAL_WINDOW_MS : null;
      await manager.save(request);
      await this.audit(
        manager,
        req,
        dto.action === "approve" ? "password_request.approve" : "password_request.reject",
        request.userId,
        { note },
      );
      return { ok: true };
    });
  }

  async updateOwn(req: Request, id: number, dto: UpdateOwnPasswordRequestDto) {
    const userId = actor(req).id;
    return this.dataSource.transaction(async (manager) => {
      const request = await manager.findOne(PasswordChangeRequest, {
        where: { id, userId },
        lock: { mode: "pessimistic_write" },
      });
      if (!request) throw new NotFoundException("Cerere inexistentă.");

      if (dto.action === "cancel") {
        if (!["pending", "approved"].includes(request.status))
          throw new ConflictException("Cererea nu mai poate fi anulată.");
        request.status = "cancelled";
        await manager.save(request);
        await this.audit(manager, req, "password_request.cancel", userId, {});
        return { ok: true };
      }

      if (
        request.status !== "approved" ||
        !request.approvedUntil ||
        Number(request.approvedUntil) < Date.now()
      )
        throw new ForbiddenException(
          "Cererea nu este aprobată sau aprobarea a expirat.",
        );
      if (typeof dto.password !== "string")
        throw new BadRequestException("Alege o parolă între 8 și 128 de caractere.");
      const user = await manager.findOne(User, {
        where: { id: userId },
        lock: { mode: "pessimistic_write" },
      });
      if (!user) throw new NotFoundException();
      user.password = passwordHash(dto.password);
      await manager.save(user);
      request.status = "completed";
      await manager.save(request);
      await this.audit(manager, req, "user.password_change", userId, {
        requestId: request.id,
      });
      // Ultimul pas din tranzacție: dacă auth nu răspunde, parola rămâne neschimbată.
      await revokeAllSessions(userId);
      return { ok: true };
    });
  }
}
