import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from "@nestjs/common";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import type { Request } from "express";
import { DataSource, EntityManager, Not, QueryFailedError, Repository } from "typeorm";
import { writeAudit } from "./audit";
import { createResetToken, revokeAllSessions } from "./auth-client";
import {
  ADMIN_ROLE,
  actor,
  field,
  permissions,
  roles,
  type Actor,
  type Permission,
} from "./domain";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { AuditLog } from "./entities/audit-log.entity";
import { RoleDefinition } from "./entities/role-definition.entity";
import { User } from "./entities/user.entity";
import { passwordHash, validPassword } from "./passwords";

const SYSTEM_ROLES: [string, string][] = [
  ["client", "Client"],
  ["agent", "Agent"],
  ["administrator", "Administrator"],
  ["custom", "Personalizat"],
];

export function duplicate(e: unknown, message: string): never {
  if (
    e instanceof QueryFailedError &&
    e.driverError &&
    typeof e.driverError === "object" &&
    "code" in e.driverError &&
    e.driverError.code === "ER_DUP_ENTRY"
  )
    throw new ConflictException(message);
  throw e;
}

@Injectable()
export class UsersService implements OnModuleInit {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(RoleDefinition)
    private readonly roleDefinitions: Repository<RoleDefinition>,
    @InjectRepository(AuditLog)
    private readonly auditLogs: Repository<AuditLog>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  /**
   * Rolurile de sistem se creează cu permisiunile implicite doar dacă lipsesc; după aceea
   * se editează din aplicație. Excepție: Administrator primește mereu toate permisiunile.
   * Contul master se creează o singură dată.
   */
  async onModuleInit() {
    for (const [code, label] of SYSTEM_ROLES) {
      const existing = await this.roleDefinitions.findOne({ where: { code } });
      const perms = roles[code] ?? [];
      if (existing) {
        if (code === ADMIN_ROLE) existing.permissions = [...permissions];
        existing.systemRole = true;
        await this.roleDefinitions.save(existing);
      } else {
        await this.roleDefinitions.save(
          this.roleDefinitions.create({
            code,
            label,
            permissions: [...perms],
            systemRole: true,
          }),
        );
      }
    }

    const masterEmail = "master@master.ro";
    const master = await this.users.findOne({ where: { email: masterEmail } });
    if (!master) {
      await this.users.save(
        this.users.create({
          email: masterEmail,
          password: passwordHash(
            process.env.MASTER_INITIAL_PASSWORD || "master",
          ),
          role: "master",
          extras: [],
          active: true,
        }),
      );
    }
  }

  /** Numărul de conturi active, altele decât `excludeId` și contul master, care au drept de administrare a conturilor. */
  private async countOtherActiveAdmins(manager: EntityManager, excludeId: number) {
    const candidates = await manager.find(User, {
      where: { active: true, id: Not(excludeId), role: Not("master") },
    });
    let count = 0;
    for (const candidate of candidates) {
      const profile = await this.profile(manager, candidate);
      if (profile.permissions.includes("accounts.manage")) count++;
    }
    return count;
  }

  async rolePermissions(
    manager: EntityManager,
    role: string,
  ): Promise<Permission[]> {
    if (role === "master") return [...permissions];
    const definition = await manager.findOne(RoleDefinition, {
      where: { code: role },
    });
    if (!definition) return roles[role] || [];
    return definition.permissions;
  }

  async profile(manager: EntityManager, user: User): Promise<Actor> {
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      active: Boolean(user.active),
      permissions: [
        ...new Set<Permission>([
          ...(await this.rolePermissions(manager, user.role)),
          ...(Array.isArray(user.extras) ? user.extras : []),
        ]),
      ],
    };
  }

  /** Datele contului curent pentru pagina „Contul meu” (sesiunile vin de la backend-auth). */
  async account(req: Request) {
    const current = actor(req);
    const user = await this.users.findOneBy({ id: current.id });
    if (!user) throw new UnauthorizedException("Autentificare necesară.");
    const definition = await this.roleDefinitions.findOne({
      where: { code: user.role },
    });
    const activity = await this.auditLogs.find({
      where: [
        { actorId: user.id },
        { entityType: "user", entityId: String(user.id) },
      ],
      order: { createdAt: "DESC" },
      take: 15,
    });
    const lastPasswordChange = await this.auditLogs.findOne({
      where: [
        { entityType: "user", entityId: String(user.id), action: "user.password_change" },
        { entityType: "user", entityId: String(user.id), action: "user.password_reset" },
      ],
      order: { createdAt: "DESC" },
    });
    return {
      user: await this.profile(this.users.manager, user),
      roleLabel:
        definition?.label ?? (user.role === "master" ? "Master" : user.role),
      lastPasswordChange: lastPasswordChange?.createdAt ?? null,
      activity,
    };
  }

  /** Generează un link de resetare cu token temporar, pe care administratorul îl trimite manual utilizatorului. */
  async createResetLink(req: Request, userId: number) {
    const target = await this.users.findOneBy({ id: userId });
    if (!target) throw new NotFoundException("Utilizator inexistent.");
    const link = await createResetToken(userId);
    await writeAudit(this.users.manager, req, "user.reset_link_create", "user", userId, {
      email: target.email,
    });
    return link;
  }

  async listUsers() {
    const list = await this.users.find({ order: { email: "ASC" } });
    return Promise.all(
      list.map(async (u) => ({
        ...(await this.profile(this.users.manager, u)),
        extras: Array.isArray(u.extras) ? u.extras : [],
      })),
    );
  }

  async createUser(req: Request, dto: CreateUserDto) {
    const role = await this.validateAccess(
      this.users.manager,
      req,
      dto.role,
      dto.extras,
    );
    try {
      const saved = await this.users.save(
        this.users.create({
          email: dto.email,
          password: passwordHash(dto.password),
          role,
          extras: dto.extras as Permission[],
          active: dto.active !== false,
        }),
      );
      await writeAudit(this.users.manager, req, "user.create", "user", saved.id, {
        email: dto.email,
        role,
      });
      return { id: saved.id };
    } catch (error) {
      duplicate(error, "Adresa este deja înregistrată.");
    }
  }

  async updateUser(req: Request, id: number, dto: UpdateUserDto) {
    return this.dataSource.transaction(async (manager) => {
      const target = await manager.findOne(User, {
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!target) throw new NotFoundException();
      if (target.role === "master" || target.id === actor(req).id)
        throw new ForbiddenException("Cont protejat.");
      const role = await this.validateAccess(manager, req, dto.role, dto.extras);
      if (
        actor(req).role !== "master" &&
        (target.role === "administrator" ||
          role === "administrator" ||
          dto.extras.some(
            (p) => !actor(req).permissions.includes(p as Permission),
          ) ||
          (await this.rolePermissions(manager, role)).some(
            (p) => !actor(req).permissions.includes(p),
          ) ||
          (await this.profile(manager, target)).permissions.some(
            (p) => !actor(req).permissions.includes(p),
          ))
      )
        throw new ForbiddenException();
      const email =
        dto.email === undefined
          ? target.email
          : field(dto.email, "E-mail", 254).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        throw new BadRequestException("Adresă de e-mail invalidă.");
      const active =
        dto.active === undefined ? Boolean(target.active) : dto.active === true;
      const targetWasAdmin = (await this.profile(manager, target)).permissions.includes(
        "accounts.manage",
      );
      const willBeAdmin =
        active &&
        new Set<Permission>([
          ...(await this.rolePermissions(manager, role)),
          ...((dto.extras as Permission[]) || []),
        ]).has("accounts.manage");
      if (
        targetWasAdmin &&
        !willBeAdmin &&
        (await this.countOtherActiveAdmins(manager, id)) === 0
      )
        throw new ForbiddenException(
          "Acesta este ultimul administrator activ — nu poate fi dezactivat sau retrogradat.",
        );
      try {
        await manager.update(User, id, {
          email,
          role,
          extras: dto.extras as Permission[],
          active,
        });
      } catch (error) {
        duplicate(error, "Adresa este deja înregistrată.");
      }
      if (typeof dto.password === "string" && dto.password.length)
        await manager.update(User, id, {
          password: passwordHash(validPassword(dto.password)),
        });
      await writeAudit(manager, req, "user.update", "user", id, {
        email,
        role,
        active,
      });
      // Ultimul pas din tranzacție: dacă auth nu răspunde, modificarea se anulează.
      if (!active || dto.password) await revokeAllSessions(id);
      return { ok: true };
    });
  }

  async deleteUser(req: Request, id: number) {
    return this.dataSource.transaction(async (manager) => {
      const target = await manager.findOne(User, {
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!target) throw new NotFoundException("Utilizator inexistent.");
      if (target.role === "master" || target.id === actor(req).id)
        throw new ForbiddenException("Cont protejat.");
      if (
        actor(req).role !== "master" &&
        (await this.profile(manager, target)).permissions.some(
          (permission) => !actor(req).permissions.includes(permission),
        )
      )
        throw new ForbiddenException(
          "Nu poți șterge un cont cu drepturi superioare.",
        );
      if (
        target.active &&
        (await this.profile(manager, target)).permissions.includes("accounts.manage") &&
        (await this.countOtherActiveAdmins(manager, id)) === 0
      )
        throw new ForbiddenException(
          "Acesta este ultimul administrator activ — nu poate fi șters.",
        );
      await manager.delete(User, id);
      await writeAudit(manager, req, "user.delete", "user", id, {
        email: target.email,
        role: target.role,
      });
      await revokeAllSessions(id);
      return { ok: true };
    });
  }

  private async validateAccess(
    manager: EntityManager,
    req: Request,
    roleValue: unknown,
    extrasValue: unknown,
  ) {
    const role = typeof roleValue === "string" ? roleValue : "";
    const definition = await manager.findOne(RoleDefinition, {
      where: { code: role },
    });
    if (
      !definition ||
      !Array.isArray(extrasValue) ||
      extrasValue.some(
        (value) =>
          typeof value !== "string" ||
          !permissions.includes(value as Permission),
      )
    )
      throw new BadRequestException("Rol sau permisiuni invalide.");
    if (
      actor(req).role !== "master" &&
      ((await this.rolePermissions(manager, role)).some(
        (permission) => !actor(req).permissions.includes(permission),
      ) ||
        extrasValue.some(
          (permission) => !actor(req).permissions.includes(permission as Permission),
        ))
    )
      throw new ForbiddenException("Nu poți acorda drepturi pe care nu le deții.");
    return role;
  }
}
