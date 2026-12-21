import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, Req } from "@nestjs/common";
import type { Request } from "express";
import { actor, requirePermission } from "./domain";
import { CreatePaymentDto, ListPaymentsQueryDto, ManualRateDto, PeriodQueryDto, VoidPaymentDto } from "./dto";
import { FinanceService } from "./finance.service";
import { RatesService } from "./rates.service";
import { ReportsService } from "./reports.service";

@Controller("finance")
export class Finance {
  constructor(
    private readonly finance: FinanceService,
    private readonly rates: RatesService,
    private readonly reports: ReportsService,
  ) {}

  // ─────────────── Cursuri ───────────────

  @Get("rates")
  latestRates(@Req() req: Request) {
    const perms = actor(req).permissions;
    if (!perms.includes("finance.view") && !perms.includes("bookings.create")) requirePermission(req, "finance.view");
    return this.rates.latest();
  }

  @Post("rates/refresh")
  refreshRates(@Req() req: Request) {
    requirePermission(req, "finance.write");
    return this.rates.refreshDaily();
  }

  @Post("rates")
  manualRate(@Req() req: Request, @Body() body: ManualRateDto) {
    requirePermission(req, "finance.write");
    return this.rates.setManual(body.date, body.currency, body.rate);
  }

  // ─────────────── Încasări ───────────────

  @Get("bookings/:id")
  booking(@Req() req: Request, @Param("id", ParseIntPipe) id: number) {
    requirePermission(req, "finance.view");
    return this.finance.bookingFinance(id);
  }

  @Get("payments")
  payments(@Req() req: Request, @Query() query: ListPaymentsQueryDto) {
    requirePermission(req, "finance.view");
    return this.finance.listPayments(query);
  }

  @Post("payments")
  addPayment(@Req() req: Request, @Body() body: CreatePaymentDto) {
    requirePermission(req, "finance.write");
    return this.finance.addPayment(actor(req), body);
  }

  @Patch("payments/:id/void")
  voidPayment(@Req() req: Request, @Param("id", ParseIntPipe) id: number, @Body() body: VoidPaymentDto) {
    requirePermission(req, "finance.write");
    return this.finance.voidPayment(actor(req), id, body.reason);
  }

  @Get("outstanding")
  outstanding(@Req() req: Request) {
    requirePermission(req, "finance.view");
    return this.reports.receivables();
  }

  // ─────────────── Rapoarte ───────────────

  @Get("reports/resources")
  resourcesReport(@Req() req: Request, @Query() q: PeriodQueryDto) {
    requirePermission(req, "reports.view");
    return this.reports.resourcesReport(q.from, q.to, q.kind || undefined);
  }

  @Get("reports/monthly")
  monthly(@Req() req: Request, @Query("months") months?: string, @Query("kind") kind?: string) {
    requirePermission(req, "reports.view");
    return this.reports.monthly(Number(months) || 12, kind || undefined);
  }
}
