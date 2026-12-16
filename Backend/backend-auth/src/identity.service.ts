import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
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
  MoreThan,
  Not,
  QueryFailedError,
  Repository,
} from "typeorm";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";
import { actor, permissions, type Actor, type Permission } from "./domain";
import { PasswordResetToken } from "./entities/password-reset-token.entity";
import { Session } from "./entities/session.entity";

/**
 * Autentificare: login, sesiuni, `/auth/me` și resetarea parolei prin link.
 *
 * Tabele proprii: `sessions`, `password_reset_tokens`.
 * `users` și `role_definitions` aparțin backend-users; aici sunt doar citite
 * prin SQL direct (plus parola, la înregistrare și la resetare).
 */

type UserRow = {
  id: number;
  email: string;
  password: string;
  role: string;
  extras: string | null;
  active: number | boolean;
};

const SESSION_TTL_MS = 86400000;
const RESET_TTL_MS = 3600000;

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

function parseList(value: unknown): Permission[] {
  if (Array.isArray(value)) return value as Permission[];
  if (typeof value !== "string" || !value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

@Injectable()
export class IdentityService {
  constructor(
    @InjectRepository(Session)
    private readonly sessions: Repository<Session>,
    @InjectRepository(PasswordResetToken)
    private readonly resetTokens: Repository<PasswordResetToken>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  private async audit(
    manager: EntityManager,
    by: { id: number; email: string },
    action: string,
    userId: number,
    details: Record<string, unknown> | null = null,
  ) {
    await manager.query(
      `INSERT INTO audit_log(actor_id, actor_email, action, entity_type, entity_id, details, created_at)
       VALUES (?, ?, ?, 'user', ?, ?, UTC_TIMESTAMP(3))`,
      [by.id, by.email, action, String(userId), details ? JSON.stringify(details) : null],
    );
  }

  /** Permisiunile efective: ale rolului plus cele extra ale utilizatorului. */
  private async profile(manager: EntityManager, user: UserRow): Promise<Actor> {
    let rolePermissions: Permission[] = [];
    if (user.role === "master") rolePermissions = [...permissions];
    else {
      const [definition] = (await manager.query(
        "SELECT permissions FROM role_definitions WHERE code = ?",
        [user.role],
      )) as { permissions: string }[];
      rolePermissions = parseList(definition?.permissions);
    }
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      active: Boolean(user.active),
      permissions: [...new Set<Permission>([...rolePermissions, ...parseList(user.extras)])],
    };
  }

  async register(dto: RegisterDto) {
    try {
      await this.dataSource.query(
        "INSERT INTO users(email, password, role, extras, active) VALUES (?, ?, 'client', '[]', 1)",
        [dto.email, passwordHash(dto.password)],
      );
    } catch (e) {
      if (
        e instanceof QueryFailedError &&
        (e.driverError as { code?: string } | undefined)?.code === "ER_DUP_ENTRY"
      )
        throw new ConflictException("Adresa este deja înregistrată.");
      throw e;
    }
    return { ok: true };
  }

  async login(dto: LoginDto, agent = "") {
    await this.sessions.delete({ expires: LessThanOrEqual(Date.now()) });
    if (
      typeof dto.password !== "string" ||
      !dto.password.length ||
      dto.password.length > 128
    )
      throw new UnauthorizedException("E-mail sau parolă incorectă.");
    const [user] = (await this.dataSource.query(
      "SELECT id, email, password, role, extras, active FROM users WHERE email = ?",
      [dto.email],
    )) as UserRow[];
    // Verificăm și când utilizatorul nu există, ca timpul de răspuns să nu-l dea de gol.
    const [salt, hash] = (user?.password || "invalid:" + "0".repeat(128)).split(":");
    const expected = Buffer.from(hash, "hex");
    const actual = scryptSync(dto.password, salt, 64);
    if (!user || expected.length !== actual.length || !timingSafeEqual(expected, actual))
      throw new UnauthorizedException("E-mail sau parolă incorectă.");
    if (!user.active) throw new ForbiddenException("Contul este dezactivat.");
    const token = randomBytes(32).toString("hex");
    await this.sessions.save(
      this.sessions.create({
        token: digest(token),
        userId: user.id,
        expires: Date.now() + SESSION_TTL_MS,
        userAgent: agent.slice(0, 255) || null,
      }),
    );
    return { token, user: await this.profile(this.dataSource.manager, user) };
  }

  async me(token: string) {
    const [user] = (await this.dataSource.query(
      `SELECT u.id, u.email, u.password, u.role, u.extras, u.active
       FROM users u JOIN sessions s ON s.user_id = u.id
       WHERE s.token = ? AND s.expires > ?`,
      [digest(token), Date.now()],
    )) as UserRow[];
    if (!user || !user.active)
      throw new UnauthorizedException("Autentificare necesară.");
    return this.profile(this.dataSource.manager, user);
  }

  async logout(token: string) {
    await this.sessions.delete({ token: digest(token) });
    return { ok: true };
  }

  /** Sesiunile active ale utilizatorului curent, pentru pagina „Contul meu”. */
  async listOwnSessions(req: Request, token: string) {
    const currentDigest = digest(token);
    const rows = await this.sessions.find({
      where: { userId: actor(req).id, expires: MoreThan(Date.now()) },
      order: { createdAt: "DESC" },
    });
    return rows.map((session) => ({
      createdAt: session.createdAt,
      expiresAt: new Date(Number(session.expires)).toISOString(),
      userAgent: session.userAgent,
      current: session.token === currentDigest,
    }));
  }

  async revokeOtherSessions(req: Request, token: string) {
    const current = actor(req);
    const result = await this.sessions.delete({
      userId: current.id,
      token: Not(digest(token)),
    });
    await this.audit(this.dataSource.manager, current, "user.sessions_revoke", current.id, {
      count: result.affected ?? 0,
    });
    return { ok: true, revoked: result.affected ?? 0 };
  }

  async resetPassword(dto: ResetPasswordDto) {
    return this.dataSource.transaction(async (manager) => {
      const link = await manager.findOne(PasswordResetToken, {
        where: { token: digest(dto.token) },
      });
      if (!link || link.expires <= Date.now())
        throw new BadRequestException("Link invalid sau expirat.");
      const [user] = (await manager.query(
        "SELECT id, email FROM users WHERE id = ? FOR UPDATE",
        [link.userId],
      )) as { id: number; email: string }[];
      if (!user) throw new BadRequestException("Link invalid sau expirat.");
      await manager.query("UPDATE users SET password = ? WHERE id = ?", [
        passwordHash(validPassword(dto.password)),
        user.id,
      ]);
      await manager.delete(Session, { userId: user.id });
      await manager.delete(PasswordResetToken, { token: link.token });
      await this.audit(manager, user, "user.password_reset", user.id);
      return { ok: true };
    });
  }

  // ---- Apeluri interne de la backend-users ----

  async revokeAllSessions(userId: number) {
    const result = await this.sessions.delete({ userId });
    return { ok: true, revoked: result.affected ?? 0 };
  }

  async createResetToken(userId: number) {
    const token = randomBytes(32).toString("hex");
    const expires = Date.now() + RESET_TTL_MS;
    await this.resetTokens.delete({ userId });
    await this.resetTokens.save(
      this.resetTokens.create({ token: digest(token), userId, expires }),
    );
    return { token, expiresAt: new Date(expires).toISOString() };
  }
}
