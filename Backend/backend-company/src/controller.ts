import { Body, Controller, Get, Put, Req } from "@nestjs/common";
import type { Request } from "express";
import { CompanyService } from "./company.service";
import { actor, requirePermission } from "./domain";
import { UpdateCompanySettingsDto } from "./dto/update-company-settings.dto";

@Controller("company")
export class Company {
  constructor(private readonly company: CompanyService) {}

  @Get()
  get(@Req() req: Request) {
    requirePermission(req, "company.view");
    return this.company.get();
  }

  @Put()
  update(@Req() req: Request, @Body() body: UpdateCompanySettingsDto) {
    requirePermission(req, "company.write");
    return this.company.update(body, actor(req).id, actor(req).email);
  }
}
