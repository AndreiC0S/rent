import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import { DataSource, QueryFailedError, Repository, SelectQueryBuilder } from "typeorm";
import { bookingClient } from "./clients";
import { AvailableVehiclesQueryDto } from "./dto/available-vehicles-query.dto";
import { ChangeBookingStatusDto } from "./dto/change-booking-status.dto";
import { CreateBookingDto } from "./dto/create-booking.dto";
import { CreateVehicleBlockDto } from "./dto/create-vehicle-block.dto";
import { ListVehicleBlocksQueryDto } from "./dto/list-vehicle-blocks-query.dto";
import { ListVehiclesQueryDto } from "./dto/list-vehicles-query.dto";
import { SaveCarDto } from "./dto/save-car.dto";
import { Actor, field, isoDay, today } from "./domain";
import { Booking } from "./entities/booking.entity";
import { CarProfile } from "./entities/car-profile.entity";
import { Car } from "./entities/car.entity";
import { VehicleBlock } from "./entities/vehicle-block.entity";
import { vehicleDetails } from "./vehicle-details";

export const documents = [
  "rca",
  "casco",
  "itp",
  "rovinieta",
  "revizie",
] as const;

/** Documente a căror lipsă/expirare blochează legal circulația — folosite doar ca avertisment la alegerea vehiculului, nu ca blocaj dur. */
const MANDATORY_DOCS = ["rca", "itp", "rovinieta"] as const;

function mandatoryDocsExpiringBy(car: Car, end: string) {
  const docs = JSON.parse(car.docs) as Record<string, string | null>;
  return MANDATORY_DOCS.filter((key) => !docs[key] || docs[key]! < end);
}

function period(from: unknown, to: unknown) {
  const start = isoDay(from),
    end = isoDay(to);
  if (start < today() || end <= start)
    throw new BadRequestException(
      "Alege o preluare începând de azi și o returnare ulterioară.",
    );
  return { start, end };
}

function clock(value: unknown, label: string) {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value))
    throw new BadRequestException(label + " este invalidă.");
  return value + ":00";
}

function effectiveDate(value: unknown, label: string) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(value) ||
    !Number.isFinite(Date.parse(value))
  )
    throw new BadRequestException(label + " este invalidă.");
  return value.replace("T", " ") + ":00";
}

function carFields(b: SaveCarDto) {
  const plate = field(b.plate, "Număr de înmatriculare", 15)
    .toUpperCase()
    .replace(/[\s-]/g, "");
  if (!/^[A-Z0-9]{3,12}$/.test(plate))
    throw new BadRequestException("Număr de înmatriculare invalid.");
  const rate = Math.round(Number(b.rate) * 100);
  if (!Number.isSafeInteger(rate) || rate < 1 || rate > 100000000)
    throw new BadRequestException("Tarif invalid.");
  if (!["ready", "service", "inspection"].includes(b.state))
    throw new BadRequestException("Stare invalidă.");
  const dates = Object.fromEntries(
    documents.map((key) => [key, b.docs?.[key] ? isoDay(b.docs[key]) : null]),
  );
  return {
    make: field(b.make, "Marcă"),
    model: field(b.model, "Model"),
    plate,
    rate,
    state: b.state,
    docs: JSON.stringify(dates),
    images: b.images?.length ? JSON.stringify(b.images.slice(0, 3)) : null,
  };
}

function profileToDetails(profile?: CarProfile | null) {
  if (!profile) return null;
  return {
    vin: profile.vin,
    year: profile.year,
    firstRegistration: profile.firstRegistration,
    registrationCertificate: profile.registrationCertificate,
    civ: profile.civ,
    trim: profile.trim,
    color: profile.color,
    body: profile.body,
    fuel: profile.fuel,
    transmission: profile.transmission,
    drive: profile.drive,
    displacement: profile.displacement,
    power: profile.power,
    seats: profile.seats,
    doors: profile.doors,
    mileage: profile.mileage,
    equipment: profile.equipment,
  };
}

const publicCar = (car: Car) => ({
  id: car.id,
  make: car.make,
  model: car.model,
  plate: car.plate,
  rate: car.rate / 100,
  state: car.state,
  docs: JSON.parse(car.docs) as Record<string, string | null>,
  images: car.images ? (JSON.parse(car.images) as string[]) : [],
  details: profileToDetails(car.profile),
});

function paging(pageValue?: number, pageSizeValue?: number) {
  const page = Math.max(1, Math.trunc(Number(pageValue) || 1));
  const pageSize = Math.min(100, Math.max(1, Math.trunc(Number(pageSizeValue) || 10)));
  return { page, pageSize, offset: (page - 1) * pageSize };
}

function applyVehicleFilters(
  qb: SelectQueryBuilder<Car>,
  query: ListVehiclesQueryDto,
) {
  const q = query.q?.trim().slice(0, 120) ?? "";
  if (q) {
    const like = `%${q}%`;
    qb.andWhere(
      "(c.make LIKE :like OR c.model LIKE :like OR c.plate LIKE :like OR CONCAT(c.make,' ',c.model) LIKE :like OR p.vin LIKE :like OR p.equipment LIKE :like)",
      { like },
    );
  }
  if (query.body?.trim()) {
    qb.andWhere("p.body = :body", { body: query.body.trim() });
  }
  if (query.fuel?.trim()) {
    qb.andWhere("p.fuel = :fuel", { fuel: query.fuel.trim() });
  }
  if (query.transmission?.trim()) {
    qb.andWhere("p.transmission = :transmission", {
      transmission: query.transmission.trim(),
    });
  }
  if (query.drive?.trim()) {
    qb.andWhere("p.drive = :drive", { drive: query.drive.trim() });
  }
  const rateMax = Number(query.rateMax);
  if (Number.isFinite(rateMax) && rateMax > 0) {
    qb.andWhere("c.rate <= :rateMax", { rateMax: Math.round(rateMax * 100) });
  }
  if (query.state?.trim()) {
    qb.andWhere("c.state = :state", { state: query.state.trim() });
  }
}

function applyProfileDetails(
  profile: CarProfile,
  details: Record<string, string | number | null>,
) {
  profile.vin = (details.vin as string) ?? null;
  profile.year = (details.year as number) ?? null;
  profile.firstRegistration = (details.firstRegistration as string) ?? null;
  profile.registrationCertificate =
    (details.registrationCertificate as string) ?? null;
  profile.civ = (details.civ as string) ?? null;
  profile.trim = (details.trim as string) ?? null;
  profile.color = (details.color as string) ?? null;
  profile.body = (details.body as string) ?? null;
  profile.fuel = (details.fuel as string) ?? null;
  profile.transmission = (details.transmission as string) ?? null;
  profile.drive = (details.drive as string) ?? null;
  profile.displacement = (details.displacement as number) ?? null;
  profile.power = (details.power as number) ?? null;
  profile.seats = (details.seats as number) ?? null;
  profile.doors = (details.doors as number) ?? null;
  profile.mileage = (details.mileage as number) ?? null;
  profile.equipment = (details.equipment as string) ?? null;
}

function duplicate(error: unknown, message: string): never {
  if (
    error instanceof QueryFailedError &&
    typeof error.driverError === "object" &&
    error.driverError &&
    "code" in error.driverError &&
    error.driverError.code === "ER_DUP_ENTRY"
  )
    throw new ConflictException(message);
  throw error;
}

@Injectable()
export class RentService {
  constructor(
    @InjectRepository(Car) private readonly cars: Repository<Car>,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(VehicleBlock) private readonly vehicleBlocks: Repository<VehicleBlock>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  /** Jurnalul de audit trăiește în backend-auth; scriem direct în tabela comună, ca în restul proiectului. */
  private async logAudit(
    user: Actor,
    action: string,
    entityType: "booking" | "car",
    entityId: number,
    details: Record<string, unknown>,
  ) {
    try {
      await this.dataSource.query(
        `INSERT INTO audit_log(actor_id, actor_email, action, entity_type, entity_id, details, created_at)
         VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))`,
        [user.id, user.email, action, entityType, String(entityId), JSON.stringify(details)],
      );
    } catch {
      /* serviciul de identitate nu a pornit încă / tabela audit_log nu există — nu blocăm operațiunea */
    }
  }

  async fleetSummary() {
    // "inspection" only flags a vehicle for a warning, it no longer blocks it from
    // counting as available — only "service" is a hard block (see availableCars()).
    const rows = (await this.dataSource.query(
      `SELECT
      COUNT(*) AS total,
      SUM(state='service') AS service,
      SUM(state IN ('ready','inspection') AND id NOT IN (SELECT vehicle FROM bookings WHERE status='active' OR (status='confirmed' AND start<=? AND finish>?))) AS available
      FROM cars`,
      [today(), today()],
    )) as Array<{
      total: number | string;
      service: number | string;
      available: number | string;
    }>;
    const summary = rows[0];
    const total = Number(summary?.total || 0),
      service = Number(summary?.service || 0),
      available = Number(summary?.available || 0);
    return {
      total,
      service,
      available,
      rented: Math.max(0, total - service - available),
    };
  }

  async listCars(query: ListVehiclesQueryDto) {
    const { page, pageSize, offset } = paging(query.page, query.pageSize);
    const countQb = this.cars
      .createQueryBuilder("c")
      .leftJoin(CarProfile, "p", "p.vehicle = c.id");
    applyVehicleFilters(countQb, query);
    const count = await countQb.getCount();
    const listQb = this.cars
      .createQueryBuilder("c")
      .leftJoinAndSelect("c.profile", "p");
    applyVehicleFilters(listQb, query);
    const items = await listQb
      .orderBy("c.make")
      .addOrderBy("c.model")
      .addOrderBy("c.plate")
      .skip(offset)
      .take(pageSize)
      .getMany();
    return {
      items: items.map(publicCar),
      total: count,
      page,
      pageSize,
      pages: Math.max(1, Math.ceil(count / pageSize)),
    };
  }

  async saveCar(user: Actor, dto: SaveCarDto, id?: number) {
    const values = carFields(dto);
    const details =
      dto.details === undefined ? undefined : vehicleDetails(dto.details);
    let vehicleId!: number;
    try {
      await this.dataSource.transaction(async (manager) => {
        const carRepo = manager.getRepository(Car);
        const profileRepo = manager.getRepository(CarProfile);
        if (id != null) {
          const car = await carRepo.findOne({
            where: { id },
            lock: { mode: "pessimistic_write" },
          });
          if (!car) throw new NotFoundException();
          Object.assign(car, values);
          await carRepo.save(car);
          vehicleId = car.id;
        } else {
          const car = carRepo.create(values);
          const saved = await carRepo.save(car);
          vehicleId = saved.id;
        }
        if (details !== undefined) {
          let profile = await profileRepo.findOne({
            where: { vehicleId },
          });
          if (!profile) profile = profileRepo.create({ vehicleId });
          applyProfileDetails(profile, details);
          await profileRepo.save(profile);
        }
      });
    } catch (error) {
      duplicate(error, "Numărul există deja în flotă.");
    }
    await this.logAudit(user, id != null ? "car.update" : "car.create", "car", vehicleId, {
      vehicle: `${values.make} ${values.model} · ${values.plate}`,
      state: values.state,
    });
    return { ok: true };
  }

  async availableCars(query: AvailableVehiclesQueryDto) {
    const { start, end } = period(query.from, query.to);
    const { page, pageSize, offset } = paging(query.page, query.pageSize);
    const day = today();
    const baseQb = this.cars
      .createQueryBuilder("c")
      .leftJoin(CarProfile, "p", "p.vehicle = c.id")
      .where("c.state IN ('ready','inspection')")
      .andWhere(
        `c.id NOT IN (SELECT vehicle FROM bookings WHERE status IN ('confirmed','active') AND start < :end AND finish > :start)`,
        { end, start },
      )
      .andWhere(
        `c.id NOT IN (SELECT vehicle FROM bookings WHERE status='active' AND finish <= :day)`,
        { day },
      )
      .andWhere(
        `c.id NOT IN (SELECT vehicle_id FROM vehicle_blocks WHERE from_date < :end AND to_date > :start)`,
        { end, start },
      );
    applyVehicleFilters(baseQb, query);
    const count = await baseQb.getCount();
    const listQb = this.cars
      .createQueryBuilder("c")
      .leftJoinAndSelect("c.profile", "p")
      .where("c.state IN ('ready','inspection')")
      .andWhere(
        `c.id NOT IN (SELECT vehicle FROM bookings WHERE status IN ('confirmed','active') AND start < :end AND finish > :start)`,
        { end, start },
      )
      .andWhere(
        `c.id NOT IN (SELECT vehicle FROM bookings WHERE status='active' AND finish <= :day)`,
        { day },
      )
      .andWhere(
        `c.id NOT IN (SELECT vehicle_id FROM vehicle_blocks WHERE from_date < :end AND to_date > :start)`,
        { end, start },
      );
    applyVehicleFilters(listQb, query);
    const items = await listQb
      .orderBy("c.make")
      .addOrderBy("c.model")
      .addOrderBy("c.plate")
      .skip(offset)
      .take(pageSize)
      .getMany();
    return {
      items: items.map((car) => ({ ...publicCar(car), docsExpiringWarning: mandatoryDocsExpiringBy(car, end) })),
      total: count,
      page,
      pageSize,
      pages: Math.max(1, Math.ceil(count / pageSize)),
    };
  }

  async listBookings(user: Actor) {
    const manage = user.permissions.includes("bookings.manage");
    const rows = (await this.dataSource.query(
      `SELECT b.*,DATE_FORMAT(b.start,'%Y-%m-%d') AS start,DATE_FORMAT(b.finish,'%Y-%m-%d') AS finish,
        TIME_FORMAT(b.pickup_time,'%H:%i') AS pickupTime,TIME_FORMAT(b.return_time,'%H:%i') AS returnTime,b.total/100.0 AS amount,c.make,c.model,c.plate,
        r.client_id AS clientId,r.creator_email AS creatorEmail,
        DATE_FORMAT(r.created_utc,'%Y-%m-%dT%H:%i:%sZ') AS createdAt,
        h.pickup_km AS pickupKm,h.pickup_fuel AS pickupFuel,h.pickup_notes AS pickupNotes,h.pickup_location AS pickupLocation,
        h.return_km AS returnKm,h.fuel_percent AS returnFuel,h.damage_notes AS returnNotes,h.return_location AS returnLocation,
        h.pickup_damage_points AS pickupDamagePoints,h.return_damage_points AS returnDamagePoints,
        DATE_FORMAT(h.pickup_utc,'%Y-%m-%dT%H:%i:%s') AS pickupAt,DATE_FORMAT(h.return_utc,'%Y-%m-%dT%H:%i:%s') AS returnAt
        FROM bookings b JOIN cars c ON c.id=b.vehicle LEFT JOIN booking_records r ON r.booking_id=b.id
        LEFT JOIN booking_handovers h ON h.booking_id=b.id WHERE ?=1 OR owner=? ORDER BY start DESC,b.id DESC`,
      [Number(manage), user.id],
    )) as Array<Record<string, unknown>>;
    // mysql2 returns the b.total/100.0 DECIMAL expression as a string; cast it so the
    // frontend's reduce() does numeric addition instead of string concatenation (NaN bug).
    return rows.map((row) => ({
      ...row,
      amount: Number(row.amount),
      pickupDamagePoints: row.pickupDamagePoints ? JSON.parse(row.pickupDamagePoints as string) : [],
      returnDamagePoints: row.returnDamagePoints ? JSON.parse(row.returnDamagePoints as string) : [],
    }));
  }

  async createBooking(user: Actor, dto: CreateBookingDto) {
    const { start, end } = period(dto.from, dto.to);
    const pickupTime = clock(dto.pickupTime ?? "09:00", "Ora preluării");
    const returnTime = clock(dto.returnTime ?? "09:00", "Ora returnării");
    const vehicle = dto.vehicle;
    if (!Number.isSafeInteger(vehicle)) throw new BadRequestException("Alege vehiculul.");
    let logDetails: Record<string, unknown> = {};
    const result = await this.dataSource.transaction(async (manager) => {
      const carRepo = manager.getRepository(Car);
      const bookingRepo = manager.getRepository(Booking);
      const car = await carRepo.findOne({
        where: { id: vehicle },
        lock: { mode: "pessimistic_write" },
      });
      if (!car) throw new NotFoundException("Mașină inexistentă.");
      const overlap = await bookingRepo
        .createQueryBuilder("b")
        .select("b.id")
        .where("b.vehicleId = :vehicle", { vehicle })
        .andWhere("b.status IN ('confirmed','active')")
        .andWhere("b.start < :end", { end })
        .andWhere("b.finish > :start", { start })
        .getOne();
      const staleActive = await bookingRepo
        .createQueryBuilder("b")
        .select("b.id")
        .where("b.vehicleId = :vehicle", { vehicle })
        .andWhere("b.status = 'active'")
        .andWhere("b.finish <= :day", { day: today() })
        .getOne();
      const blocked = await manager.query(
        `SELECT id FROM vehicle_blocks WHERE vehicle_id=? AND from_date<? AND to_date>? LIMIT 1`,
        [vehicle, end, start],
      );
      if (car.state === "service" || overlap || staleActive || blocked.length)
        throw new ConflictException(
          "Mașina nu mai este disponibilă în intervalul ales.",
        );
      const client = await bookingClient(manager, user, dto.clientId, dto.customer);
      const days = (Date.parse(end) - Date.parse(start)) / 86400000;
      const booking = await bookingRepo.save(
        bookingRepo.create({
          vehicleId: vehicle,
          owner: user.id,
          customer: client.name,
          start,
          finish: end,
          pickupTime,
          returnTime,
          total: String(days * car.rate),
          status: "confirmed",
        }),
      );
      await manager.query(
        `INSERT INTO booking_records(booking_id,client_id,creator_email,created_utc)
        VALUES(?,?,?,UTC_TIMESTAMP(3))`,
        [booking.id, client.id, user.email],
      );
      logDetails = {
        vehicle: `${car.make} ${car.model} · ${car.plate}`,
        client: client.name,
        start,
        finish: end,
        pickupTime,
        returnTime,
        total: (days * car.rate) / 100,
      };
      return { id: booking.id };
    });
    await this.logAudit(user, "booking.create", "booking", result.id, logDetails);
    return result;
  }

  async changeBookingStatus(
    user: Actor,
    bookingId: number,
    dto: ChangeBookingStatusDto,
  ) {
    const manage = user.permissions.includes("bookings.manage");
    const ref = await this.bookings.findOne({
      where: { id: bookingId },
      select: ["id", "vehicleId"],
    });
    if (!ref) throw new NotFoundException();
    let logAction = "";
    let logDetails: Record<string, unknown> = {};
    const result = await this.dataSource.transaction(async (manager) => {
      const carRepo = manager.getRepository(Car);
      const bookingRepo = manager.getRepository(Booking);
      const car = await carRepo.findOne({
        where: { id: ref.vehicleId },
        lock: { mode: "pessimistic_write" },
      });
      if (!car) throw new NotFoundException();
      const row = await bookingRepo.findOne({ where: { id: bookingId } });
      if (!row) throw new NotFoundException();
      if (!manage && (row.owner !== user.id || dto.status !== "cancelled"))
        throw new ForbiddenException();
      const cancel = row.status === "confirmed" && dto.status === "cancelled";
      const pickup =
        manage &&
        row.status === "confirmed" &&
        dto.status === "active" &&
        String(row.start) <= today() &&
        today() < String(row.finish);
      const drop = manage && row.status === "active" && dto.status === "returned";
      const noShow = manage && row.status === "confirmed" && dto.status === "no_show";
      const complete = manage && row.status === "returned" && dto.status === "completed";
      if (!cancel && !pickup && !drop && !noShow && !complete)
        throw new ConflictException(
          "Tranziție indisponibilă pentru această rezervare.",
        );
      if (cancel) {
        logAction = "booking.cancel";
        logDetails = {
          vehicle: `${car.make} ${car.model} · ${car.plate}`,
          period: `${row.start} – ${row.finish}`,
        };
      }
      if (noShow) {
        logAction = "booking.no_show";
        logDetails = {
          vehicle: `${car.make} ${car.model} · ${car.plate}`,
          period: `${row.start} – ${row.finish}`,
        };
      }
      if (complete) {
        logAction = "booking.complete";
        logDetails = {
          vehicle: `${car.make} ${car.model} · ${car.plate}`,
          period: `${row.start} – ${row.finish}`,
        };
      }
      if (pickup) {
        const activeOther = await bookingRepo.findOne({
          where: { vehicleId: row.vehicleId, status: "active" },
        });
        if (activeOther || car.state === "service")
          throw new ConflictException("Vehiculul nu poate fi predat acum.");
        const details = dto.pickupDetails;
        const km = Math.trunc(Number(details?.km)),
          fuel = Math.trunc(Number(details?.fuel));
        const notes =
          typeof details?.notes === "string" ? details.notes.trim() : "";
        const location =
          typeof details?.location === "string" ? details.location.trim() : "";
        const effectiveAt = effectiveDate(details?.effectiveAt, "Data predării");
        if (!Number.isSafeInteger(km) || km < 0 || km > 5000000)
          throw new BadRequestException("Kilometraj invalid.");
        if (!Number.isSafeInteger(fuel) || fuel < 0 || fuel > 100)
          throw new BadRequestException("Nivel de combustibil invalid.");
        if (notes.length > 1000)
          throw new BadRequestException("Observațiile sunt prea lungi.");
        if (location.length > 200)
          throw new BadRequestException("Locația este prea lungă.");
        const damagePoints = details?.damagePoints?.length
          ? JSON.stringify(details.damagePoints)
          : null;
        await manager.query(
          `INSERT INTO booking_handovers(booking_id,pickup_utc,pickup_km,pickup_fuel,pickup_notes,pickup_location,pickup_damage_points) VALUES(?,?,?,?,?,?,?)
          ON DUPLICATE KEY UPDATE pickup_utc=?,pickup_km=?,pickup_fuel=?,pickup_notes=?,pickup_location=?,pickup_damage_points=?`,
          [
            row.id,
            effectiveAt,
            km,
            fuel,
            notes || null,
            location || null,
            damagePoints,
            effectiveAt,
            km,
            fuel,
            notes || null,
            location || null,
            damagePoints,
          ],
        );
        logAction = "booking.handover";
        logDetails = {
          vehicle: `${car.make} ${car.model} · ${car.plate}`,
          km,
          fuel,
          notes: notes || null,
          location: location || null,
          effectiveAt,
        };
      }
      if (drop) {
        const details = dto.returnDetails;
        const km = Math.trunc(Number(details?.km)),
          fuel = Math.trunc(Number(details?.fuel));
        const notes =
          typeof details?.notes === "string" ? details.notes.trim() : "";
        const location =
          typeof details?.location === "string" ? details.location.trim() : "";
        const effectiveAt = effectiveDate(
          details?.effectiveAt,
          "Data returnării",
        );
        if (!Number.isSafeInteger(km) || km < 0 || km > 5000000)
          throw new BadRequestException("Kilometraj invalid.");
        if (!Number.isSafeInteger(fuel) || fuel < 0 || fuel > 100)
          throw new BadRequestException("Nivel de combustibil invalid.");
        if (notes.length > 1000)
          throw new BadRequestException("Observațiile sunt prea lungi.");
        if (location.length > 200)
          throw new BadRequestException("Locația este prea lungă.");
        const pickupRows = await manager.query(
          `SELECT pickup_km AS pickupKm FROM booking_handovers WHERE booking_id=? LIMIT 1`,
          [row.id],
        );
        const pickupKm = pickupRows[0]?.pickupKm;
        if (pickupKm != null && km < Number(pickupKm))
          throw new BadRequestException(
            "Kilometrajul la returnare nu poate fi mai mic decât cel de la predare.",
          );
        const returnDamagePoints = details?.damagePoints?.length
          ? JSON.stringify(details.damagePoints)
          : null;
        await manager.query(
          `INSERT INTO booking_handovers(booking_id,return_utc,return_km,fuel_percent,damage_notes,return_location,return_damage_points)
          VALUES(?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE return_utc=?,return_km=?,fuel_percent=?,damage_notes=?,return_location=?,return_damage_points=?`,
          [
            row.id,
            effectiveAt,
            km,
            fuel,
            notes || null,
            location || null,
            returnDamagePoints,
            effectiveAt,
            km,
            fuel,
            notes || null,
            location || null,
            returnDamagePoints,
          ],
        );
        car.state = "inspection";
        await carRepo.save(car);
        const profileRepo = manager.getRepository(CarProfile);
        let profile = await profileRepo.findOne({ where: { vehicleId: car.id } });
        if (!profile) profile = profileRepo.create({ vehicleId: car.id });
        profile.mileage = km;
        await profileRepo.save(profile);
        logAction = "booking.return";
        logDetails = {
          vehicle: `${car.make} ${car.model} · ${car.plate}`,
          km,
          fuel,
          notes: notes || null,
          location: location || null,
          effectiveAt,
          pickupKm: pickupKm != null ? Number(pickupKm) : null,
        };
      }
      row.status = dto.status;
      await bookingRepo.save(row);
      return { ok: true };
    });
    await this.logAudit(user, logAction, "booking", bookingId, logDetails);
    return result;
  }

  assertFleetListAccess(permissions: Actor["permissions"]) {
    if (
      !permissions.includes("fleet.view") &&
      !permissions.includes("documents.view") &&
      !permissions.includes("dashboard.view")
    )
      throw new ForbiddenException("Permisiune insuficientă.");
  }

  async listVehicleBlocks(query: ListVehicleBlocksQueryDto) {
    const where = query.vehicleId ? { vehicleId: query.vehicleId } : {};
    const blocks = await this.vehicleBlocks.find({
      where,
      order: { fromDate: "DESC" },
    });
    return blocks.map((b) => ({
      id: b.id,
      vehicleId: b.vehicleId,
      from: b.fromDate,
      to: b.toDate,
      reason: b.reason,
      createdBy: b.createdBy,
      createdAt: b.createdUtc,
    }));
  }

  async createVehicleBlock(user: Actor, dto: CreateVehicleBlockDto) {
    const from = isoDay(dto.from);
    const to = isoDay(dto.to);
    if (to <= from)
      throw new BadRequestException("Data de sfârșit trebuie să fie după data de început.");
    const car = await this.cars.findOne({ where: { id: dto.vehicleId } });
    if (!car) throw new NotFoundException("Mașină inexistentă.");
    const block = await this.vehicleBlocks.save(
      this.vehicleBlocks.create({
        vehicleId: dto.vehicleId,
        fromDate: from,
        toDate: to,
        reason: dto.reason?.trim() || null,
        createdBy: user.id,
        createdUtc: new Date(),
      }),
    );
    await this.logAudit(user, "vehicle.block.create", "car", dto.vehicleId, {
      vehicle: `${car.make} ${car.model} · ${car.plate}`,
      from,
      to,
      reason: block.reason,
    });
    return { id: block.id };
  }

  async deleteVehicleBlock(user: Actor, id: number) {
    const block = await this.vehicleBlocks.findOne({ where: { id } });
    if (!block) throw new NotFoundException();
    const car = await this.cars.findOne({ where: { id: block.vehicleId } });
    await this.vehicleBlocks.delete(id);
    await this.logAudit(user, "vehicle.block.delete", "car", block.vehicleId, {
      vehicle: car ? `${car.make} ${car.model} · ${car.plate}` : undefined,
      from: block.fromDate,
      to: block.toDate,
      reason: block.reason,
    });
    return { ok: true };
  }
}