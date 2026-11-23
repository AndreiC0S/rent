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
import { actor, requirePermission } from "./domain";
import { CreateDamageDto } from "./dto/create-damage.dto";
import { CreateMaintenanceDto } from "./dto/create-maintenance.dto";
import { ListDamageQueryDto } from "./dto/list-damage-query.dto";
import { ListMaintenanceQueryDto } from "./dto/list-maintenance-query.dto";
import { UpdateDamageDto } from "./dto/update-damage.dto";
import { UpdateMaintenanceDto } from "./dto/update-maintenance.dto";
import { MaintenanceService } from "./maintenance.service";

@Controller("maintenance")
export class Maintenance {
  constructor(private readonly maintenance: MaintenanceService) {}

  @Get("open")
  open(@Req() req: Request) {
    requirePermission(req, "maintenance.view");
    return this.maintenance.openSummary();
  }

  @Get("records")
  listRecords(@Req() req: Request, @Query() query: ListMaintenanceQueryDto) {
    requirePermission(req, "maintenance.view");
    return this.maintenance.listMaintenance(query);
  }

  @Post("records")
  createRecord(@Req() req: Request, @Body() body: CreateMaintenanceDto) {
    requirePermission(req, "maintenance.write");
    return this.maintenance.createMaintenance(body, actor(req));
  }

  @Patch("records/:id")
  updateRecord(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: UpdateMaintenanceDto,
  ) {
    requirePermission(req, "maintenance.write");
    return this.maintenance.updateMaintenance(id, body, actor(req));
  }

  @Get("damage")
  listDamage(@Req() req: Request, @Query() query: ListDamageQueryDto) {
    requirePermission(req, "maintenance.view");
    return this.maintenance.listDamage(query);
  }

  @Post("damage")
  createDamage(@Req() req: Request, @Body() body: CreateDamageDto) {
    requirePermission(req, "maintenance.write");
    return this.maintenance.createDamage(body, actor(req));
  }

  @Patch("damage/:id")
  updateDamage(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: UpdateDamageDto,
  ) {
    requirePermission(req, "maintenance.write");
    return this.maintenance.updateDamage(id, body, actor(req));
  }
}
