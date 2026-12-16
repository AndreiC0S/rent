import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { AuditLogService } from "./audit-log.service";
import { requirePermission } from "./domain";
import { CreateRoleDto } from "./dto/create-role.dto";
import { CreateUserDto } from "./dto/create-user.dto";
import { ListAuditLogDto } from "./dto/list-audit-log.dto";
import { UpdateRoleDto } from "./dto/update-role.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { RolesService } from "./roles.service";
import { UsersService } from "./users.service";

@Controller("users/accounts")
export class Accounts {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@Req() req: Request) {
    requirePermission(req, "users.manage");
    return this.users.listUsers();
  }

  @Post()
  create(@Req() req: Request, @Body() body: CreateUserDto) {
    requirePermission(req, "users.manage");
    return this.users.createUser(req, body);
  }

  @Patch(":id")
  update(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: UpdateUserDto,
  ) {
    requirePermission(req, "users.manage");
    return this.users.updateUser(req, id, body);
  }

  @Delete(":id")
  remove(@Req() req: Request, @Param("id", ParseIntPipe) id: number) {
    requirePermission(req, "users.manage");
    return this.users.deleteUser(req, id);
  }

  @Post(":id/reset-link")
  resetLink(@Req() req: Request, @Param("id", ParseIntPipe) id: number) {
    requirePermission(req, "users.manage");
    return this.users.createResetLink(req, id);
  }
}

@Controller("users/roles")
export class Roles {
  constructor(private readonly roles: RolesService) {}

  @Get()
  list(@Req() req: Request) {
    return this.roles.listRoles(req);
  }

  @Post()
  create(@Req() req: Request, @Body() body: CreateRoleDto) {
    requirePermission(req, "roles.manage");
    return this.roles.createRole(req, body);
  }

  @Patch(":id")
  update(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: UpdateRoleDto,
  ) {
    requirePermission(req, "roles.manage");
    return this.roles.updateRole(req, id, body);
  }
}

@Controller("users/account")
export class Account {
  constructor(private readonly users: UsersService) {}

  @Get()
  get(@Req() req: Request) {
    return this.users.account(req);
  }
}

@Controller("users/audit-log")
export class AuditLogs {
  constructor(private readonly audit: AuditLogService) {}

  @Get()
  list(@Req() req: Request, @Query() query: ListAuditLogDto) {
    return this.audit.list(req, query);
  }
}
