import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Post,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";
import { IdentityService } from "./identity.service";

@Controller("auth")
export class Identity {
  constructor(private readonly identity: IdentityService) {}

  @Post("register")
  register(@Body() body: RegisterDto) {
    return this.identity.register(body);
  }

  @Post("login")
  login(@Body() body: LoginDto, @Headers("x-client-agent") agent = "") {
    return this.identity.login(body, agent);
  }

  @Get("me")
  me(@Headers("authorization") token = "") {
    return this.identity.me(token);
  }

  @Post("logout")
  logout(@Headers("authorization") token = "") {
    return this.identity.logout(token);
  }

  @Get("sessions")
  sessions(@Req() req: Request, @Headers("authorization") token = "") {
    return this.identity.listOwnSessions(req, token);
  }

  @Delete("other-sessions")
  revokeOtherSessions(@Req() req: Request, @Headers("authorization") token = "") {
    return this.identity.revokeOtherSessions(req, token);
  }

  @Post("reset-password")
  resetPassword(@Body() body: ResetPasswordDto) {
    return this.identity.resetPassword(body);
  }
}

/**
 * Rute folosite doar de backend-users (protejate de `x-internal-key`).
 * API Gateway nu le expune: rutează numai `/auth/*`.
 */
@Controller("internal")
export class Internal {
  constructor(private readonly identity: IdentityService) {}

  @Delete("sessions/:userId")
  revokeAllSessions(@Param("userId", ParseIntPipe) userId: number) {
    return this.identity.revokeAllSessions(userId);
  }

  @Post("reset-links/:userId")
  createResetToken(@Param("userId", ParseIntPipe) userId: number) {
    return this.identity.createResetToken(userId);
  }
}
