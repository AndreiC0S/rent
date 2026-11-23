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
import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type { Request } from "express";
import {
  DataSource,
  EntityManager,
  LessThanOrEqual,
  Not,
  QueryFailedError,
  Repository,
} from "typeorm";
import { ChangePasswordDto } from "./dto/change-password.dto";
import { CreateResetLinkDto } from "./dto/create-reset-link.dto";
import { CreateRoleDto } from "./dto/create-role.dto";
import { CreateUserDto } from "./dto/create-user.dto";
import { ListAuditLogDto } from "./dto/list-audit-log.dto";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";
import { UpdateRoleDto } from "./dto/update-role.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import {
  actor,
  field,
  permissions,
  roles,
  type Actor,
  type Permission,
} from "./domain";
import { AuditLog } from "./entities/audit-log.entity";
import { PasswordResetToken } from "./entities/password-reset-token.entity";
import { RoleDefinition } from "./entities/role-definition.entity";
import { Session } from "./entities/session.entity";
import { User } from "./entities/user.entity";

const SYSTEM_ROLES: [string, string][] = [
  ["client", "Client"],
  ["agent", "Agent"],
  ["administrator", "Administrator"],
  ["custom", "Personalizat"],
];

function passwordHash(
  password: string,
  salt = randomBytes(16).toString("hex"),
) {
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
}

function validPassword(value: unknown): string {
  if (typeof value !== "string" || value.length < 8 || value.length > 128)
    throw new BadRequestException(
      "Alege o parolă între 8 și 128 de caractere.",
    );
  return value;
}

const digest = (s: string) => createHash("sha256").update(s).digest("hex");

function duplicate(e: unknown, message: string): never {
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
export class IdentityService implements OnModuleInit {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Session)
    private readonly sessions: Repository<Session>,
    @InjectRepository(RoleDefinition)
    private readonly roleDefinitions: Repository<RoleDefinition>,
    @InjectRepository(AuditLog)
    private readonly auditLogs: Repository<AuditLog>,
    @InjectRepository(PasswordResetToken)
    private readonly resetTokens: Repository<PasswordResetToken>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  private async logAudit(
    manager: EntityManager,
    req: Request,
    action: string,
    entityType: string,
    entityId: string | number | null,
    details?: Record<string, unknown>,
  ) {
    const current = actor(req);
    await manager.save(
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

  async listAuditLog(req: Request, query: ListAuditLogDto) {
    const requiredPermission: Permission =
      query.entityType === "booking"
        ? "bookings.view"
        : query.entityType === "client"
          ? "clients.view"
          : query.entityType === "maintenance" || query.entityType === "damage"
            ? "maintenance.view"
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

  async onModuleInit() {
    for (const [code, label] of SYSTEM_ROLES) {
      const existing = await this.roleDefinitions.findOne({ where: { code } });
      const perms = roles[code] ?? [];
      if (existing) {
        existing.permissions = [...perms];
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

  private async rolePermissions(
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

  async register(dto: RegisterDto) {
    try {
      await this.users.save(
        this.users.create({
          email: dto.email,
          password: passwordHash(dto.password),
          role: "client",
          extras: [],
          active: true,
        }),
      );
    } catch (e) {
      duplicate(e, "Adresa este deja înregistrată.");
    }
    return { ok: true };
  }

  async login(dto: LoginDto) {
    await this.sessions.delete({ expires: LessThanOrEqual(Date.now()) });
    return this.dataSource.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: { email: dto.email },
        lock: { mode: "pessimistic_write" },
      });
      if (
        typeof dto.password !== "string" ||
        !dto.password.length ||
        dto.password.length > 128
      )
        throw new UnauthorizedException("E-mail sau parolă incorectă.");
      const [salt, hash] = (
        user?.password || "invalid:" + "0".repeat(128)
      ).split(":");
      if (
        !timingSafeEqual(
          Buffer.from(hash, "hex"),
          scryptSync(dto.password, salt, 64),
        ) ||
        !user
      )
        throw new UnauthorizedException("E-mail sau parolă incorectă.");
      if (!user.active)
        throw new ForbiddenException("Contul este dezactivat.");
      const token = randomBytes(32).toString("hex");
      await manager.save(
        manager.create(Session, {
          token: digest(token),
          userId: user.id,
          expires: Date.now() + 86400000,
        }),
      );
      return { token, user: await this.profile(manager, user) };
    });
  }

  async me(token: string) {
    const row = await this.users
      .createQueryBuilder("u")
      .innerJoin(Session, "s", "s.user_id = u.id")
      .where("s.token = :token", { token: digest(token) })
      .andWhere("s.expires > :now", { now: Date.now() })
      .getOne();
    if (!row || !row.active)
      throw new UnauthorizedException("Autentificare necesară.");
    return this.profile(this.users.manager, row);
  }

  async logout(token: string) {
    await this.sessions.delete({ token: digest(token) });
    return { ok: true };
  }

  async changePassword(req: Request, dto: ChangePasswordDto) {
    const id = actor(req).id;
    await this.dataSource.transaction(async (manager) => {
      const user = await manager.findOne(User, {
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!user) throw new UnauthorizedException("Autentificare necesară.");
      const salt = user.password.split(":")[0];
      if (
        typeof dto.current !== "string" ||
        dto.current.length > 128 ||
        passwordHash(dto.current, salt) !== user.password
      )
        throw new ForbiddenException("Parola curentă este incorectă.");
      user.password = passwordHash(validPassword(dto.password));
      await manager.save(user);
      await manager.delete(Session, { userId: id });
      await this.logAudit(manager, req, "user.password_change", "user", id);
    });
    return { ok: true };
  }

  /** Generează un link de resetare cu token temporar, pe care administratorul îl trimite manual utilizatorului. */
  async createResetLink(req: Request, dto: CreateResetLinkDto) {
    const target = await this.users.findOneBy({ id: dto.userId });
    if (!target) throw new NotFoundException("Utilizator inexistent.");
    const tokenPlain = randomBytes(32).toString("hex");
    const expires = Date.now() + 3600000;
    await this.resetTokens.delete({ userId: dto.userId });
    await this.resetTokens.save(
      this.resetTokens.create({
        token: digest(tokenPlain),
        userId: dto.userId,
        expires,
      }),
    );
    await this.logAudit(
      this.users.manager,
      req,
      "user.reset_link_create",
      "user",
      dto.userId,
      { email: target.email },
    );
    return { token: tokenPlain, expiresAt: new Date(expires).toISOString() };
  }

  async resetPassword(dto: ResetPasswordDto) {
    return this.dataSource.transaction(async (manager) => {
      const link = await manager.findOne(PasswordResetToken, {
        where: { token: digest(dto.token) },
      });
      if (!link || link.expires <= Date.now())
        throw new BadRequestException("Link invalid sau expirat.");
      const user = await manager.findOne(User, {
        where: { id: link.userId },
        lock: { mode: "pessimistic_write" },
      });
      if (!user) throw new BadRequestException("Link invalid sau expirat.");
      user.password = passwordHash(validPassword(dto.password));
      await manager.save(user);
      await manager.delete(Session, { userId: user.id });
      await manager.delete(PasswordResetToken, { token: link.token });
      await manager.save(
        manager.create(AuditLog, {
          actorId: user.id,
          actorEmail: user.email,
          action: "user.password_reset",
          entityType: "user",
          entityId: String(user.id),
          details: null,
        }),
      );
      return { ok: true };
    });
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
      await this.logAudit(this.users.manager, req, "user.create", "user", saved.id, {
        email: dto.email,
        role,
      });
      return { id: saved.id };
    } catch (error) {
      duplicate(error, "Adresa este deja înregistrată.");
    }
  }

  async updateUser(req: Request, idParam: string, dto: UpdateUserDto) {
    const id = Number(idParam);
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
      if (!active || dto.password)
        await manager.delete(Session, { userId: id });
      await this.logAudit(manager, req, "user.update", "user", id, {
        email,
        role,
        active,
      });
      return { ok: true };
    });
  }

  async deleteUser(req: Request, idParam: string) {
    const id = Number(idParam);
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
      await manager.delete(Session, { userId: id });
      await manager.delete(User, id);
      await this.logAudit(manager, req, "user.delete", "user", id, {
        email: target.email,
        role: target.role,
      });
      return { ok: true };
    });
  }

  async listRoles(req: Request) {
    const current = actor(req);
    if (
      !current.permissions.includes("users.manage") &&
      !current.permissions.includes("roles.manage")
    )
      throw new ForbiddenException("Permisiune insuficientă.");
    const definitions = await this.roleDefinitions.find({
      where: { code: Not("client") },
      order: { systemRole: "DESC", label: "ASC" },
    });
    return definitions.map((role) => ({
      id: role.id,
      code: role.code,
      label: role.label,
      systemRole: Boolean(role.systemRole),
      permissions: role.permissions,
    }));
  }

  async createRole(req: Request, body: CreateRoleDto) {
    const label = field(body.label, "Denumire rol", 80);
    const rolePermissions = this.validateRolePermissions(req, body.permissions);
    const base =
      label
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 36) || "rol";
    const code = `${base}-${randomBytes(3).toString("hex")}`;
    const saved = await this.roleDefinitions.save(
      this.roleDefinitions.create({
        code,
        label,
        permissions: rolePermissions,
        systemRole: false,
      }),
    );
    await this.logAudit(this.roleDefinitions.manager, req, "role.create", "role", saved.id, {
      label,
      permissions: rolePermissions,
    });
    return { id: saved.id, code };
  }

  async updateRole(req: Request, idParam: string, body: UpdateRoleDto) {
    const id = Number(idParam);
    const role = await this.roleDefinitions.findOne({ where: { id } });
    if (!role) throw new NotFoundException("Rol inexistent.");
    if (role.systemRole)
      throw new ForbiddenException("Rolurile de sistem nu pot fi modificate.");
    const label = field(body.label, "Denumire rol", 80);
    const rolePermissions = this.validateRolePermissions(req, body.permissions);
    role.label = label;
    role.permissions = rolePermissions;
    await this.roleDefinitions.save(role);
    await this.logAudit(this.roleDefinitions.manager, req, "role.update", "role", id, {
      label,
      permissions: rolePermissions,
    });
    return { ok: true };
  }

  private validateRolePermissions(req: Request, value: unknown): Permission[] {
    if (
      !Array.isArray(value) ||
      value.some(
        (permission) =>
          typeof permission !== "string" ||
          !permissions.includes(permission as Permission),
      )
    )
      throw new BadRequestException("Permisiuni invalide.");
    const result = [...new Set(value)] as Permission[];
    if (
      actor(req).role !== "master" &&
      result.some((permission) => !actor(req).permissions.includes(permission))
    )
      throw new ForbiddenException(
        "Nu poți include drepturi pe care nu le deții.",
      );
    return result;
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