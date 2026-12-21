import { BadRequestException, Body, Controller, Get, Param, ParseIntPipe, Post, Query, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { actor, requirePermission } from "../common/actor";
import { ListInvoicesQueryDto, SyncDto, TestInvoiceDto } from "./invoices.dto";
import { InvoicesService } from "./invoices.service";

/** Facturile din SPV: preluare (sync), listă și descărcare XML / PDF. */
@Controller("efactura")
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Post("sync")
  sync(@Req() req: Request, @Body() body: SyncDto) {
    requirePermission(req, "efactura.write");
    return this.invoices.sync(body.days, actor(req));
  }

  @Post("test-invoice")
  testInvoice(@Req() req: Request, @Body() body: TestInvoiceDto) {
    requirePermission(req, "efactura.write");
    return this.invoices.sendTestInvoice(body, actor(req));
  }

  @Get("uploads/:index")
  uploadStatus(@Req() req: Request, @Param("index") index: string) {
    requirePermission(req, "efactura.view");
    if (!/^\d{1,20}$/.test(index)) throw new BadRequestException("Index de încărcare invalid.");
    return this.invoices.uploadStatus(index);
  }

  @Get("invoices")
  list(@Req() req: Request, @Query() query: ListInvoicesQueryDto) {
    requirePermission(req, "efactura.view");
    return this.invoices.list(query);
  }

  @Get("invoices/:id/xml")
  async xml(@Req() req: Request, @Res() res: Response, @Param("id", ParseIntPipe) id: number) {
    requirePermission(req, "efactura.view");
    this.send(res, await this.invoices.xml(id), "application/xml; charset=utf-8");
  }

  @Get("invoices/:id/pdf")
  async pdf(@Req() req: Request, @Res() res: Response, @Param("id", ParseIntPipe) id: number) {
    requirePermission(req, "efactura.view");
    this.send(res, await this.invoices.pdf(id), "application/pdf");
  }

  private send(res: Response, file: { body: Buffer; fileName: string }, type: string) {
    res.setHeader("content-type", type);
    res.setHeader("content-disposition", `attachment; filename="${file.fileName}"`);
    res.send(file.body);
  }
}
