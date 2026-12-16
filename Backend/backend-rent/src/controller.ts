import {
  Controller,
  Delete,
  Get,
  Body,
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
import { SaveCarDto } from "./dto/save-car.dto";
import { RentService } from "./rent.service";

@Controller("rent")
export class Rent {
  constructor(private readonly rent: RentService) {}

  @Get("fleet-summary")
  fleetSummary(@Req() req: Request) {
    requirePermission(req, "dashboard.view");
    return this.rent.fleetSummary();
  }

  @Get("cars")
  cars(@Req() req: Request, @Query() query: ListVehiclesQueryDto) {
    this.rent.assertFleetListAccess(actor(req).permissions);
    return this.rent.listCars(query);
  }

  @Post("cars")
  add(@Req() req: Request, @Body() body: SaveCarDto) {
    requirePermission(req, "fleet.write");
    return this.rent.saveCar(actor(req), body);
  }

  @Patch("cars/:id")
  edit(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: SaveCarDto,
  ) {
    requirePermission(req, "fleet.write");
    return this.rent.saveCar(actor(req), body, id);
  }

  @Get("available")
  available(@Req() req: Request, @Query() query: AvailableVehiclesQueryDto) {
    requirePermission(req, "bookings.create");
    return this.rent.availableCars(query);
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
  change(
    @Req() req: Request,
    @Param("id", ParseIntPipe) id: number,
    @Body() body: ChangeBookingStatusDto,
  ) {
    return this.rent.changeBookingStatus(actor(req), id, body);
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