import { Body, Controller, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Query, Req } from "@nestjs/common";
import { Type } from "class-transformer";
import { IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from "class-validator";
import type { Request } from "express";
import { NotifyService } from "./notify.service";

type Actor = { id: number; email: string; permissions: string[] };
const actor = (req: Request): Actor => JSON.parse(String(req.headers["x-actor"]));
function requireManage(req: Request) {
  if (!actor(req).permissions.includes("notifications.manage")) throw new ForbiddenException("Permisiune insuficientă.");
}

class SettingsDto {
  @IsOptional() @IsBoolean() enabled?: boolean;
  @IsOptional() @IsEmail() adminEmail?: string;
  @IsOptional() @IsInt() @Min(1) @Max(168) reminderHours?: number;
  @IsOptional() @IsInt() @Min(1) @Max(120) docsWarningDays?: number;
  @IsOptional() @IsEmail() replyTo?: string;
}
class TemplateDto {
  @IsOptional() @IsString() @MaxLength(200) subject?: string;
  @IsOptional() @IsString() @MaxLength(10000) body?: string;
  @IsOptional() @IsBoolean() enabled?: boolean;
}
class TestDto {
  @IsEmail() to!: string;
}
class OutboxQuery {
  @IsOptional() @IsIn(["pending", "sent", "failed", "logged", "skipped"]) status?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
}

@Controller("notify")
export class Notify {
  constructor(private readonly notify: NotifyService) {}

  @Get("settings")
  settings(@Req() req: Request) {
    requireManage(req);
    return this.notify.settings();
  }

  @Patch("settings")
  saveSettings(@Req() req: Request, @Body() body: SettingsDto) {
    requireManage(req);
    return this.notify.saveSettings(body);
  }

  @Get("templates")
  templates(@Req() req: Request) {
    requireManage(req);
    return this.notify.templates();
  }

  @Patch("templates/:code")
  saveTemplate(@Req() req: Request, @Param("code") code: string, @Body() body: TemplateDto) {
    requireManage(req);
    return this.notify.saveTemplate(code, body);
  }

  @Post("test")
  test(@Req() req: Request, @Body() body: TestDto) {
    requireManage(req);
    return this.notify.test(body.to);
  }

  @Get("outbox")
  outbox(@Req() req: Request, @Query() q: OutboxQuery) {
    requireManage(req);
    return this.notify.outbox(q.status, q.page ?? 1);
  }

  @Post("outbox/:id/retry")
  retry(@Req() req: Request, @Param("id", ParseIntPipe) id: number) {
    requireManage(req);
    return this.notify.retry(id);
  }
}
