import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import type { Request } from "express";
import { ClientsService } from "./clients.service";
import { actor, requirePermission } from "./domain";
import { AddBankDto } from "./dto/add-bank.dto";
import { CreateClientDto } from "./dto/create-client.dto";
import { ListClientsQueryDto } from "./dto/list-clients-query.dto";
import { UpdateClientDto } from "./dto/update-client.dto";

@Controller("client/clients")
export class Clients {
  constructor(private readonly clients: ClientsService) {}

  @Get()
  list(@Req() req: Request, @Query() query: ListClientsQueryDto) {
    requirePermission(req, "clients.view");
    return this.clients.list(query);
  }

  @Get("company-lookup")
  lookup(@Req() req: Request, @Query("cui") cui: string) {
    requirePermission(req, "clients.write");
    return this.clients.lookupCompany(cui);
  }

  @Get(":id")
  detail(@Req() req: Request, @Param("id", ParseIntPipe) id: number) {
    requirePermission(req, "clients.view");
    return this.clients.detail(id);
  }

  @Get(":id/history")
  history(@Req() req: Request, @Param("id", ParseIntPipe) id: number) {
    requirePermission(req, "clients.view");
    return this.clients.history(id);
  }

  @Post()
  create(@Req() req: Request, @Body() body: CreateClientDto) {
    requirePermission(req, "clients.write");
    return this.clients.create(body, actor(req));
  }

  @Patch(":id")
  edit(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: UpdateClientDto,
  ) {
    requirePermission(req, "clients.write");
    return this.clients.update(id, body, actor(req));
  }

  @Post(":id/banks")
  addBank(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: AddBankDto,
  ) {
    requirePermission(req, "clients.write");
    return this.clients.addBank(id, body, actor(req));
  }
}