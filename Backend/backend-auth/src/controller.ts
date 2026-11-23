import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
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
import { actor, requirePermission } from "./domain";
import { IdentityService } from "./identity.service";

@Controller("auth")
export class Identity {
  constructor(private readonly identity: IdentityService) {}

  @Post("register")
  register(@Body() body: RegisterDto) {
    return this.identity.register(body);
  }

  @Post("login")
  login(@Body() body: LoginDto) {
    return this.identity.login(body);
  }

  @Get("me")
  me(@Headers("authorization") token = "") {
    return this.identity.me(token);
  }

  @Post("logout")
  logout(@Headers("authorization") token = "") {
    return this.identity.logout(token);
  }

  @Patch("password")
  password(@Req() req: Request, @Body() body: ChangePasswordDto) {
    return this.identity.changePassword(req, body);
  }

  @Post("reset-links")
  createResetLink(@Req() req: Request, @Body() body: CreateResetLinkDto) {
    requirePermission(req, "users.manage");
    return this.identity.createResetLink(req, body);
  }

  @Post("reset-password")
  resetPassword(@Body() body: ResetPasswordDto) {
    return this.identity.resetPassword(body);
  }

  @Get("users")
  users(@Req() req: Request) {
    requirePermission(req, "users.manage");
    return this.identity.listUsers();
  }

  @Post("users")
  createUser(@Req() req: Request, @Body() body: CreateUserDto) {
    requirePermission(req, "users.manage");
    return this.identity.createUser(req, body);
  }

  @Patch("users/:id")
  updateUser(
    @Req() req: Request,
    @Param("id") id: string,
    @Body() body: UpdateUserDto,
  ) {
    requirePermission(req, "users.manage");
    return this.identity.updateUser(req, id, body);
  }

  @Delete("users/:id")
  deleteUser(@Req() req: Request, @Param("id") id: string) {
    requirePermission(req, "users.manage");
    return this.identity.deleteUser(req, id);
  }

  @Get("audit-log")
  listAuditLog(@Req() req: Request, @Query() query: ListAuditLogDto) {
    return this.identity.listAuditLog(req, query);
  }

  @Get("roles")
  listRoles(@Req() req: Request) {
    return this.identity.listRoles(req);
  }

  @Post("roles")
  createRole(@Req() req: Request, @Body() body: CreateRoleDto) {
    requirePermission(req, "roles.manage");
    return this.identity.createRole(req, body);
  }

  @Patch("roles/:id")
  updateRole(
    @Req() req: Request,
    @Param("id") id: string,
    @Body() body: UpdateRoleDto,
  ) {
    requirePermission(req, "roles.manage");
    return this.identity.updateRole(req, id, body);
  }
}