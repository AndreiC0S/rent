import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import type { Request } from "express";
import { randomBytes } from "node:crypto";
import { Not, Repository } from "typeorm";
import { writeAudit } from "./audit";
import { ADMIN_ROLE, actor, field, permissions, type Permission } from "./domain";
import { CreateRoleDto } from "./dto/create-role.dto";
import { UpdateRoleDto } from "./dto/update-role.dto";
import { RoleDefinition } from "./entities/role-definition.entity";

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(RoleDefinition)
    private readonly roleDefinitions: Repository<RoleDefinition>,
  ) {}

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
      editable: role.code !== ADMIN_ROLE,
      permissions: role.permissions,
    }));
  }

  async createRole(req: Request, body: CreateRoleDto) {
    const label = field(body.label, "Denumire rol", 80);
    const rolePermissions = this.validateRolePermissions(req, body.permissions);
    const base =
      label
        .normalize("NFD")
        .replace(/[̀-ͯ]/g, "")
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
    await writeAudit(this.roleDefinitions.manager, req, "role.create", "role", saved.id, {
      label,
      permissions: rolePermissions,
    });
    return { id: saved.id, code };
  }

  async updateRole(req: Request, id: number, body: UpdateRoleDto) {
    const role = await this.roleDefinitions.findOne({ where: { id } });
    if (!role) throw new NotFoundException("Rol inexistent.");
    if (role.code === ADMIN_ROLE)
      throw new ForbiddenException(
        "Rolul Administrator include mereu toate permisiunile și nu poate fi modificat.",
      );
    const label = field(body.label, "Denumire rol", 80);
    const rolePermissions = this.validateRolePermissions(req, body.permissions);
    role.label = label;
    role.permissions = rolePermissions;
    await this.roleDefinitions.save(role);
    await writeAudit(this.roleDefinitions.manager, req, "role.update", "role", id, {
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
}
