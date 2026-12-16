import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { requirePermission } from "./domain";
import { CreatePasswordRequestDto } from "./dto/create-password-request.dto";
import { ResolvePasswordRequestDto } from "./dto/resolve-password-request.dto";
import { UpdateOwnPasswordRequestDto } from "./dto/update-own-password-request.dto";
import { PasswordRequestsService } from "./password-requests.service";

/**
 * Cereri de schimbare a parolei.
 * - `/users/my-password-requests`: utilizatorul curent își creează, anulează sau finalizează cererile.
 * - `/users/password-requests`: cei cu `passwords.manage` le văd pe toate și le aprobă sau resping.
 */
@Controller("users")
export class PasswordRequests {
  constructor(private readonly requests: PasswordRequestsService) {}

  @Get("my-password-requests")
  listOwn(@Req() req: Request) {
    return this.requests.listOwn(req);
  }

  @Post("my-password-requests")
  create(@Req() req: Request, @Body() body: CreatePasswordRequestDto) {
    return this.requests.create(req, body);
  }

  @Patch("my-password-requests/:id")
  updateOwn(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: UpdateOwnPasswordRequestDto,
  ) {
    return this.requests.updateOwn(req, id, body);
  }

  @Get("password-requests")
  listAll(@Req() req: Request) {
    requirePermission(req, "passwords.manage");
    return this.requests.listAll();
  }

  @Patch("password-requests/:id")
  resolve(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: ResolvePasswordRequestDto,
  ) {
    requirePermission(req, "passwords.manage");
    return this.requests.resolve(req, id, body);
  }
}
