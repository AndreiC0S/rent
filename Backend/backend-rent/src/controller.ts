import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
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
import { AvailableVehiclesQueryDto } from "./dto/available-vehicles-query.dto";
import { ChangeBookingStatusDto } from "./dto/change-booking-status.dto";
import { CreateBookingDto } from "./dto/create-booking.dto";
import { CreateVehicleBlockDto } from "./dto/create-vehicle-block.dto";
import { ListVehicleBlocksQueryDto } from "./dto/list-vehicle-blocks-query.dto";
import { ListVehiclesQueryDto } from "./dto/list-vehicles-query.dto";
import { SaveLocationDto } from "./dto/save-location.dto";
import { ResourceStateDto, SaveResourceDto } from "./dto/save-resource.dto";
import { CURRENCIES, KIND_ATTRIBUTES, KIND_DOCS, KINDS, MANDATORY_DOCS, RATE_UNITS } from "./kinds";
import { RentService } from "./rent.service";
import { PricingService } from "./pricing.service";
import { CalendarQueryDto, RescheduleBookingDto } from "./dto/calendar.dto";
import { QuoteDto, SaveDurationDiscountDto, SaveExtraDto, SavePriceRuleDto } from "./dto/pricing.dto";

@Controller("rent")
export class Rent {
  constructor(
    private readonly rent: RentService,
    private readonly pricing: PricingService,
  ) {}

  private canSeePricing(req: Request) {
    const perms = actor(req).permissions;
    if (!perms.includes("fleet.view") && !perms.includes("bookings.create"))
      throw new ForbiddenException("Permisiune insuficientă.");
  }

  // ─────────────── Tarife ───────────────

  @Post("quote")
  quote(@Req() req: Request, @Body() body: QuoteDto) {
    requirePermission(req, "bookings.create");
    return this.rent.quote(actor(req), body);
  }

  @Get("price-rules")
  priceRules(@Req() req: Request) {
    this.canSeePricing(req);
    return this.pricing.listRules();
  }

  @Post("price-rules")
  addPriceRule(@Req() req: Request, @Body() body: SavePriceRuleDto) {
    requirePermission(req, "fleet.write");
    return this.pricing.saveRule(actor(req), body);
  }

  @Patch("price-rules/:id")
  editPriceRule(@Req() req: Request, @Param("id", ParseIntPipe) id: number, @Body() body: SavePriceRuleDto) {
    requirePermission(req, "fleet.write");
    return this.pricing.saveRule(actor(req), body, id);
  }

  @Delete("price-rules/:id")
  deletePriceRule(@Req() req: Request, @Param("id", ParseIntPipe) id: number) {
    requirePermission(req, "fleet.write");
    return this.pricing.deleteRule(actor(req), id);
  }

  @Get("duration-discounts")
  durationDiscounts(@Req() req: Request) {
    this.canSeePricing(req);
    return this.pricing.listDiscounts();
  }

  @Post("duration-discounts")
  addDiscount(@Req() req: Request, @Body() body: SaveDurationDiscountDto) {
    requirePermission(req, "fleet.write");
    return this.pricing.saveDiscount(actor(req), body);
  }

  @Patch("duration-discounts/:id")
  editDiscount(@Req() req: Request, @Param("id", ParseIntPipe) id: number, @Body() body: SaveDurationDiscountDto) {
    requirePermission(req, "fleet.write");
    return this.pricing.saveDiscount(actor(req), body, id);
  }

  @Delete("duration-discounts/:id")
  deleteDiscount(@Req() req: Request, @Param("id", ParseIntPipe) id: number) {
    requirePermission(req, "fleet.write");
    return this.pricing.deleteDiscount(actor(req), id);
  }

  @Get("extras")
  extras(@Req() req: Request, @Query("kind") kind?: string, @Query("currency") currency?: string) {
    this.canSeePricing(req);
    return this.pricing.listExtras(kind || undefined, currency || undefined);
  }

  @Post("extras")
  addExtra(@Req() req: Request, @Body() body: SaveExtraDto) {
    requirePermission(req, "fleet.write");
    return this.pricing.saveExtra(actor(req), body);
  }

  @Patch("extras/:id")
  editExtra(@Req() req: Request, @Param("id", ParseIntPipe) id: number, @Body() body: SaveExtraDto) {
    requirePermission(req, "fleet.write");
    return this.pricing.saveExtra(actor(req), body, id);
  }

  @Get("fleet-summary")
  fleetSummary(@Req() req: Request) {
    requirePermission(req, "dashboard.view");
    return this.rent.fleetSummary();
  }

  /** Tipurile, unitățile, valutele și câmpurile pe tip: frontendul își construiește formularele din ele. */
  @Get("meta")
  async meta() {
    return {
      kinds: KINDS,
      enabledKinds: await this.rent.enabledKinds(),
      rateUnits: RATE_UNITS,
      currencies: CURRENCIES,
      docs: KIND_DOCS,
      mandatoryDocs: MANDATORY_DOCS,
      attributes: KIND_ATTRIBUTES,
    };
  }

  // Resurse generale (vehicule, apartamente, utilaje).
  @Get("resources")
  resources(@Req() req: Request, @Query() query: ListVehiclesQueryDto) {
    this.rent.assertFleetListAccess(actor(req).permissions);
    return this.rent.listResources(query);
  }

  @Get("resources/:id")
  resource(@Req() req: Request, @Param("id", ParseIntPipe) id: number) {
    this.rent.assertFleetListAccess(actor(req).permissions);
    return this.rent.getResource(id);
  }

  @Post("resources")
  addResource(@Req() req: Request, @Body() body: SaveResourceDto) {
    requirePermission(req, "fleet.write");
    return this.rent.saveResource(actor(req), body);
  }

  @Patch("resources/:id")
  editResource(@Req() req: Request, @Param("id", ParseIntPipe) id: number, @Body() body: SaveResourceDto) {
    requirePermission(req, "fleet.write");
    return this.rent.saveResource(actor(req), body, id);
  }

  @Patch("resources/:id/state")
  setState(@Req() req: Request, @Param("id", ParseIntPipe) id: number, @Body() body: ResourceStateDto) {
    requirePermission(req, "fleet.write");
    return this.rent.setResourceState(actor(req), id, body.state);
  }

  // Alias-uri vechi: /rent/cars lucrează doar cu vehicule.
  @Get("cars")
  cars(@Req() req: Request, @Query() query: ListVehiclesQueryDto) {
    this.rent.assertFleetListAccess(actor(req).permissions);
    return this.rent.listResources({ ...query, kind: query.kind ?? "vehicle" });
  }

  @Post("cars")
  add(@Req() req: Request, @Body() body: SaveResourceDto) {
    requirePermission(req, "fleet.write");
    return this.rent.saveResource(actor(req), { ...body, kind: body.kind ?? "vehicle" });
  }

  @Patch("cars/:id")
  edit(@Req() req: Request, @Param("id", ParseIntPipe) id: number, @Body() body: SaveResourceDto) {
    requirePermission(req, "fleet.write");
    return this.rent.saveResource(actor(req), body, id);
  }

  @Get("available")
  available(@Req() req: Request, @Query() query: AvailableVehiclesQueryDto) {
    requirePermission(req, "bookings.create");
    return this.rent.availableResources(query);
  }

  @Get("locations")
  locations(@Req() req: Request) {
    const perms = actor(req).permissions;
    if (!perms.includes("fleet.view") && !perms.includes("bookings.create") && !perms.includes("dashboard.view"))
      throw new ForbiddenException("Permisiune insuficientă.");
    return this.rent.listLocations();
  }

  @Post("locations")
  addLocation(@Req() req: Request, @Body() body: SaveLocationDto) {
    requirePermission(req, "fleet.write");
    return this.rent.saveLocation(actor(req), body);
  }

  @Patch("locations/:id")
  editLocation(@Req() req: Request, @Param("id", ParseIntPipe) id: number, @Body() body: SaveLocationDto) {
    requirePermission(req, "fleet.write");
    return this.rent.saveLocation(actor(req), body, id);
  }

  @Get("bookings")
  list(@Req() req: Request) {
    requirePermission(req, "bookings.view");
    return this.rent.listBookings(actor(req));
  }

  @Post("bookings")
  book(@Req() req: Request, @Body() body: CreateBookingDto) {
    requirePermission(req, "bookings.create");
    return this.rent.createBooking(actor(req), body);
  }

  @Patch("bookings/:id")
  change(@Req() req: Request, @Param("id", ParseIntPipe) id: number, @Body() body: ChangeBookingStatusDto) {
    return this.rent.changeBookingStatus(actor(req), id, body);
  }

  @Get("calendar")
  calendar(@Req() req: Request, @Query() query: CalendarQueryDto) {
    const perms = actor(req).permissions;
    if (!perms.includes("bookings.view") && !perms.includes("fleet.view"))
      throw new ForbiddenException("Permisiune insuficientă.");
    return this.rent.calendar(actor(req), query);
  }

  @Patch("bookings/:id/reschedule")
  reschedule(@Req() req: Request, @Param("id", ParseIntPipe) id: number, @Body() body: RescheduleBookingDto) {
    requirePermission(req, "bookings.manage");
    return this.rent.reschedule(actor(req), id, body);
  }

  @Get("vehicle-blocks")
  listVehicleBlocks(@Req() req: Request, @Query() query: ListVehicleBlocksQueryDto) {
    this.rent.assertFleetListAccess(actor(req).permissions);
    return this.rent.listVehicleBlocks(query);
  }

  @Post("vehicle-blocks")
  createVehicleBlock(@Req() req: Request, @Body() body: CreateVehicleBlockDto) {
    requirePermission(req, "fleet.write");
    return this.rent.createVehicleBlock(actor(req), body);
  }

  @Delete("vehicle-blocks/:id")
  deleteVehicleBlock(@Req() req: Request, @Param("id", ParseIntPipe) id: number) {
    requirePermission(req, "fleet.write");
    return this.rent.deleteVehicleBlock(actor(req), id);
  }
}
