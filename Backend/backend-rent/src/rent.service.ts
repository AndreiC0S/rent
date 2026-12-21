import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import { DataSource, EntityManager, QueryFailedError, Repository, SelectQueryBuilder } from "typeorm";
import { bookingClient } from "./clients";
import { AvailableVehiclesQueryDto } from "./dto/available-vehicles-query.dto";
import { ChangeBookingStatusDto } from "./dto/change-booking-status.dto";
import { CreateBookingDto } from "./dto/create-booking.dto";
import { CreateVehicleBlockDto } from "./dto/create-vehicle-block.dto";
import { HandoverDetailsDto } from "./dto/handover-details.dto";
import { ListVehicleBlocksQueryDto } from "./dto/list-vehicle-blocks-query.dto";
import { ListVehiclesQueryDto } from "./dto/list-vehicles-query.dto";
import { SaveLocationDto } from "./dto/save-location.dto";
import { SaveResourceDto } from "./dto/save-resource.dto";
import { Actor, field, isoDay, now, today } from "./domain";
import { Booking } from "./entities/booking.entity";
import { CarProfile } from "./entities/car-profile.entity";
import { Car } from "./entities/car.entity";
import { Location } from "./entities/location.entity";
import { VehicleBlock } from "./entities/vehicle-block.entity";
import {
  DEFAULT_UNIT,
  Kind,
  KIND_DOCS,
  KINDS,
  kindOf,
  MANDATORY_DOCS,
  RateUnit,
  resourceLabel,
  validateAttributes,
} from "./kinds";
import { vehicleDetails } from "./vehicle-details";
import { QuoteDto } from "./dto/pricing.dto";
import { CalendarQueryDto, RescheduleBookingDto } from "./dto/calendar.dto";
import { PricingService, publicQuote } from "./pricing.service";

/** Păstrat pentru compatibilitate: documentele urmărite la vehicule. */
export const documents = KIND_DOCS.vehicle;

const parseJson = <T>(value: string | null | undefined, fallback: T): T => {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};

function mandatoryDocsExpiringBy(car: Car, end: string) {
  const docs = parseJson<Record<string, string | null>>(car.docs, {});
  return (MANDATORY_DOCS[car.kind as Kind] ?? []).filter((key) => !docs[key] || docs[key]! < end);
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

/** Orele implicite de preluare/returnare: la apartamente check-in/check-out, altfel 09:00. */
function defaultTimes(car?: Pick<Car, "kind" | "attributes"> | null, kind?: string) {
  const k = car?.kind ?? kind;
  if (k === "apartment") {
    const attrs = parseJson<Record<string, unknown>>(car?.attributes, {});
    return {
      from: typeof attrs.checkInTime === "string" ? attrs.checkInTime : "14:00",
      to: typeof attrs.checkOutTime === "string" ? attrs.checkOutTime : "11:00",
    };
  }
  return { from: "09:00", to: "09:00" };
}

/**
 * Intervalul exact al unei închirieri. Închirierile pe ore pot începe și se pot termina în aceeași zi;
 * restul cer cel puțin o zi calendaristică.
 */
function rentalWindow(
  from: unknown,
  to: unknown,
  fromTime: string,
  toTime: string,
  unit: RateUnit | null,
) {
  const start = isoDay(from),
    end = isoDay(to);
  const pickupTime = clock(fromTime, "Ora preluării"),
    returnTime = clock(toTime, "Ora returnării");
  const startAt = `${start} ${pickupTime}`,
    endAt = `${end} ${returnTime}`;
  const sameDayAllowed = unit === "hour" || unit === null;
  if (start < today() || endAt <= startAt || (!sameDayAllowed && end <= start))
    throw new BadRequestException(
      unit === "hour"
        ? "Alege o preluare începând de azi și o returnare ulterioară."
        : "Alege o preluare începând de azi și o returnare într-o zi ulterioară.",
    );
  return { start, end, pickupTime, returnTime, startAt, endAt };
}

const money = (minor: number | string) => Number(minor) / 100;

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

const publicResource = (car: Car, locations?: Map<number, string>) => ({
  id: car.id,
  kind: car.kind as Kind,
  name: car.name || [car.make, car.model].filter(Boolean).join(" "),
  label: resourceLabel(car),
  make: car.make ?? "",
  model: car.model ?? "",
  plate: car.plate ?? "",
  rate: money(car.rate),
  rateUnit: car.rateUnit as RateUnit,
  currency: car.currency,
  vatRate: car.vatRate,
  pricesIncludeVat: Boolean(car.pricesIncludeVat),
  locationId: car.locationId,
  locationName: car.locationId ? (locations?.get(car.locationId) ?? null) : null,
  state: car.state,
  active: Boolean(car.active),
  docs: parseJson<Record<string, string | null>>(car.docs, {}),
  images: parseJson<string[]>(car.images, []),
  attributes: parseJson<Record<string, unknown>>(car.attributes, {}),
  details: profileToDetails(car.profile),
});

function paging(pageValue?: number, pageSizeValue?: number) {
  const page = Math.max(1, Math.trunc(Number(pageValue) || 1));
  const pageSize = Math.min(100, Math.max(1, Math.trunc(Number(pageSizeValue) || 10)));
  return { page, pageSize, offset: (page - 1) * pageSize };
}

/** `kinds` = tipurile activate în Companie; resursele altor tipuri nu apar în liste. */
function applyResourceFilters(qb: SelectQueryBuilder<Car>, query: ListVehiclesQueryDto, kinds: readonly string[]) {
  qb.andWhere("c.kind IN (:...enabledKinds)", { enabledKinds: kinds });
  const q = query.q?.trim().slice(0, 120) ?? "";
  if (q) {
    const like = `%${q}%`;
    qb.andWhere(
      "(c.name LIKE :like OR c.make LIKE :like OR c.model LIKE :like OR c.plate LIKE :like OR CONCAT(COALESCE(c.make,''),' ',COALESCE(c.model,'')) LIKE :like OR c.attributes LIKE :like OR p.vin LIKE :like OR p.equipment LIKE :like)",
      { like },
    );
  }
  if (query.kind) qb.andWhere("c.kind = :kind", { kind: query.kind });
  if (query.locationId) qb.andWhere("c.location_id = :locationId", { locationId: query.locationId });
  if (!query.includeInactive) qb.andWhere("c.active = 1");
  if (query.body?.trim()) qb.andWhere("p.body = :body", { body: query.body.trim() });
  if (query.fuel?.trim()) qb.andWhere("p.fuel = :fuel", { fuel: query.fuel.trim() });
  if (query.transmission?.trim())
    qb.andWhere("p.transmission = :transmission", { transmission: query.transmission.trim() });
  if (query.drive?.trim()) qb.andWhere("p.drive = :drive", { drive: query.drive.trim() });
  const rateMax = Number(query.rateMax);
  if (Number.isFinite(rateMax) && rateMax > 0)
    qb.andWhere("c.rate <= :rateMax", { rateMax: Math.round(rateMax * 100) });
  if (query.state?.trim()) qb.andWhere("c.state = :state", { state: query.state.trim() });
}

/** Resursa e liberă în [startAt, endAt): fără rezervări suprapuse, fără predare restantă, fără blocaj. */
function applyFreeWindow(qb: SelectQueryBuilder<Car>, startAt: string, endAt: string) {
  qb.andWhere("c.state IN ('ready','inspection')")
    .andWhere(
      `c.id NOT IN (SELECT vehicle FROM bookings WHERE status IN ('confirmed','active') AND start_at < :endAt AND end_at > :startAt)`,
      { endAt, startAt },
    )
    .andWhere(`c.id NOT IN (SELECT vehicle FROM bookings WHERE status='active' AND end_at <= :nowAt)`, {
      nowAt: now(),
    })
    .andWhere(
      `c.id NOT IN (SELECT vehicle_id FROM vehicle_blocks WHERE TIMESTAMP(from_date) < :endAt AND TIMESTAMP(to_date) > :startAt)`,
      { endAt, startAt },
    );
}

function applyProfileDetails(profile: CarProfile, details: Record<string, string | number | null>) {
  profile.vin = (details.vin as string) ?? null;
  profile.year = (details.year as number) ?? null;
  profile.firstRegistration = (details.firstRegistration as string) ?? null;
  profile.registrationCertificate = (details.registrationCertificate as string) ?? null;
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

type BookingWindowRow = {
  id: number;
  vehicle: number;
  owner: number;
  status: string;
  start: string;
  finish: string;
  startAt: string;
  endAt: string;
};

@Injectable()
export class RentService implements OnModuleInit {
  constructor(
    @InjectRepository(Car) private readonly cars: Repository<Car>,
    @InjectRepository(Location) private readonly locations: Repository<Location>,
    @InjectRepository(VehicleBlock) private readonly vehicleBlocks: Repository<VehicleBlock>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly pricing: PricingService,
  ) {}

  /** Completează coloanele noi pentru datele create înainte de resursele generale. Idempotent. */
  async onModuleInit() {
    await this.dataSource.query(
      `UPDATE cars SET name=TRIM(CONCAT(COALESCE(make,''),' ',COALESCE(model,''))) WHERE name IS NULL OR name=''`,
    );
    await this.dataSource.query(
      `UPDATE bookings SET start_at=TIMESTAMP(start,pickup_time), end_at=TIMESTAMP(finish,return_time) WHERE start_at IS NULL OR end_at IS NULL`,
    );
    await this.dataSource.query(
      `UPDATE bookings SET units=GREATEST(1,DATEDIFF(finish,start)) WHERE units=1 AND rate_unit='day' AND DATEDIFF(finish,start)>1`,
    );
  }

  /** Jurnalul de audit trăiește în backend-users; scriem direct în tabela comună, ca în restul proiectului. */
  private async logAudit(
    user: Actor,
    action: string,
    entityType: "booking" | "car" | "location",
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
      /* tabela audit_log nu există încă — nu blocăm operațiunea */
    }
  }

  private async locationNames() {
    const rows = await this.locations.find({ select: ["id", "name"] });
    return new Map(rows.map((l) => [l.id, l.name]));
  }

  // ───────────────────────────── Rezumat ─────────────────────────────

  async fleetSummary() {
    const rows = (await this.dataSource.query(
      `SELECT kind,
      COUNT(*) AS total,
      SUM(state='service') AS service,
      SUM(state IN ('ready','inspection') AND id NOT IN (SELECT vehicle FROM bookings WHERE status='active' OR (status='confirmed' AND start_at<=? AND end_at>?))) AS available
      FROM cars WHERE active=1 AND kind IN (?) GROUP BY kind`,
      [now(), now(), await this.enabledKinds()],
    )) as Array<{ kind: string; total: string; service: string; available: string }>;
    const byKind = Object.fromEntries(
      rows.map((r) => {
        const total = Number(r.total || 0),
          service = Number(r.service || 0),
          available = Number(r.available || 0);
        return [r.kind, { total, service, available, rented: Math.max(0, total - service - available) }];
      }),
    ) as Record<string, { total: number; service: number; available: number; rented: number }>;
    const sum = (k: "total" | "service" | "available" | "rented") =>
      Object.values(byKind).reduce((acc, v) => acc + v[k], 0);
    return {
      total: sum("total"),
      service: sum("service"),
      available: sum("available"),
      rented: sum("rented"),
      byKind,
    };
  }

  // ───────────────────────────── Resurse ─────────────────────────────

  async listResources(query: ListVehiclesQueryDto) {
    const { page, pageSize, offset } = paging(query.page, query.pageSize);
    const kinds = await this.enabledKinds();
    const countQb = this.cars.createQueryBuilder("c").leftJoin(CarProfile, "p", "p.vehicle = c.id");
    applyResourceFilters(countQb, query, kinds);
    const count = await countQb.getCount();
    const listQb = this.cars.createQueryBuilder("c").leftJoinAndSelect("c.profile", "p");
    applyResourceFilters(listQb, query, kinds);
    const items = await listQb
      .orderBy("c.kind")
      .addOrderBy("c.name")
      .addOrderBy("c.plate")
      .skip(offset)
      .take(pageSize)
      .getMany();
    const names = await this.locationNames();
    return {
      items: items.map((c) => publicResource(c, names)),
      total: count,
      page,
      pageSize,
      pages: Math.max(1, Math.ceil(count / pageSize)),
    };
  }

  async getResource(id: number) {
    const car = await this.cars.findOne({ where: { id }, relations: { profile: true } });
    if (!car) throw new NotFoundException("Resursă inexistentă.");
    return publicResource(car, await this.locationNames());
  }

  /**
   * Tipurile de resurse activate în Companie (company_settings.enabled_kinds).
   * Dacă backend-company nu a creat încă coloana, nu blocăm nimic.
   */
  async enabledKinds(manager: EntityManager = this.dataSource.manager): Promise<Kind[]> {
    try {
      const rows = (await manager.query(`SELECT enabled_kinds AS k FROM company_settings WHERE id=1`)) as Array<{ k: string | null }>;
      if (!rows[0]) return ["vehicle"];
      const set = new Set(String(rows[0].k ?? "").split(","));
      const kinds = KINDS.filter((k) => set.has(k));
      return kinds.length ? kinds : ["vehicle"];
    } catch {
      return [...KINDS];
    }
  }

  private async assertKindEnabled(kind: Kind, manager?: EntityManager) {
    if (!(await this.enabledKinds(manager)).includes(kind))
      throw new BadRequestException(
        "Firma nu are activat acest tip de resursă. Îl poți activa din Companie → Activitate.",
      );
  }

  private async resourceFields(dto: SaveResourceDto, existing: Car | null) {
    const kind = kindOf(existing?.kind ?? dto.kind ?? "vehicle");
    if (existing && dto.kind && dto.kind !== existing.kind)
      throw new BadRequestException("Tipul unei resurse existente nu se poate schimba.");
    if (!existing) await this.assertKindEnabled(kind);
    let plate: string | null = null;
    let make: string | null = dto.make?.trim() || null;
    let model: string | null = dto.model?.trim() || null;
    if (kind === "vehicle") {
      plate = field(dto.plate, "Număr de înmatriculare", 15).toUpperCase().replace(/[\s-]/g, "");
      if (!/^[A-Z0-9]{3,12}$/.test(plate)) throw new BadRequestException("Număr de înmatriculare invalid.");
      make = field(dto.make, "Marcă");
      model = field(dto.model, "Model");
    }
    const name =
      dto.name?.trim() ||
      (kind === "vehicle" ? `${make} ${model}` : existing?.name?.trim() || field(dto.name, "Denumire", 160));
    const rate = Math.round(Number(dto.rate) * 100);
    if (!Number.isSafeInteger(rate) || rate < 1 || rate > 100000000) throw new BadRequestException("Tarif invalid.");
    const allowedDocs = KIND_DOCS[kind];
    const previousDocs = parseJson<Record<string, string | null>>(existing?.docs, {});
    const docs = Object.fromEntries(
      allowedDocs.map((key) => [
        key,
        dto.docs === undefined ? (previousDocs[key] ?? null) : dto.docs[key] ? isoDay(dto.docs[key]) : null,
      ]),
    );
    let locationId: number | null = existing?.locationId ?? null;
    if (dto.locationId !== undefined) {
      locationId = dto.locationId ?? null;
      if (locationId && !(await this.locations.exist({ where: { id: locationId } })))
        throw new BadRequestException("Locație inexistentă.");
    }
    const attributes =
      dto.attributes !== undefined
        ? validateAttributes(kind, dto.attributes)
        : parseJson<Record<string, unknown>>(existing?.attributes, {});
    return {
      kind,
      name,
      make,
      model,
      plate,
      rate,
      rateUnit: dto.rateUnit ?? existing?.rateUnit ?? DEFAULT_UNIT[kind],
      currency: dto.currency ?? existing?.currency ?? "RON",
      vatRate: dto.vatRate ?? existing?.vatRate ?? 21,
      pricesIncludeVat: dto.pricesIncludeVat ?? existing?.pricesIncludeVat ?? true,
      locationId,
      state: dto.state,
      active: dto.active ?? existing?.active ?? true,
      docs: JSON.stringify(docs),
      images: dto.images !== undefined ? (dto.images.length ? JSON.stringify(dto.images.slice(0, 3)) : null) : (existing?.images ?? null),
      attributes: Object.keys(attributes).length ? JSON.stringify(attributes) : null,
    };
  }

  async saveResource(user: Actor, dto: SaveResourceDto, id?: number) {
    const details = dto.details === undefined ? undefined : vehicleDetails(dto.details);
    let resourceId!: number;
    let values!: Awaited<ReturnType<RentService["resourceFields"]>>;
    try {
      await this.dataSource.transaction(async (manager) => {
        const carRepo = manager.getRepository(Car);
        const profileRepo = manager.getRepository(CarProfile);
        if (id != null) {
          const car = await carRepo.findOne({ where: { id }, lock: { mode: "pessimistic_write" } });
          if (!car) throw new NotFoundException();
          values = await this.resourceFields(dto, car);
          Object.assign(car, values);
          await carRepo.save(car);
          resourceId = car.id;
        } else {
          values = await this.resourceFields(dto, null);
          const saved = await carRepo.save(carRepo.create(values));
          resourceId = saved.id;
        }
        if (details !== undefined && values.kind === "vehicle") {
          let profile = await profileRepo.findOne({ where: { vehicleId: resourceId } });
          if (!profile) profile = profileRepo.create({ vehicleId: resourceId });
          applyProfileDetails(profile, details);
          await profileRepo.save(profile);
        }
      });
    } catch (error) {
      duplicate(error, "Numărul de înmatriculare există deja.");
    }
    await this.logAudit(user, id != null ? "car.update" : "car.create", "car", resourceId, {
      vehicle: resourceLabel(values),
      kind: values.kind,
      state: values.state,
    });
    return { ok: true, id: resourceId };
  }

  /** Schimbă doar starea tehnică (de ex. „verificat” după returnare sau curățenie). */
  async setResourceState(user: Actor, id: number, state: string) {
    const car = await this.cars.findOne({ where: { id } });
    if (!car) throw new NotFoundException("Resursă inexistentă.");
    const previous = car.state;
    car.state = state;
    await this.cars.save(car);
    await this.logAudit(user, "car.state", "car", id, { vehicle: resourceLabel(car), from: previous, to: state });
    return { ok: true };
  }

  async availableResources(query: AvailableVehiclesQueryDto) {
    const defaults = defaultTimes(null, query.kind);
    // Fereastra se validează fără unitate (permite aceeași zi); fiecare resursă își aplică regula la rezervare.
    const { end, startAt, endAt } = rentalWindow(
      query.from,
      query.to,
      query.fromTime ?? defaults.from,
      query.toTime ?? defaults.to,
      null,
    );
    const { page, pageSize, offset } = paging(query.page, query.pageSize);
    const kinds = await this.enabledKinds();
    const countQb = this.cars.createQueryBuilder("c").leftJoin(CarProfile, "p", "p.vehicle = c.id");
    applyFreeWindow(countQb, startAt, endAt);
    applyResourceFilters(countQb, query, kinds);
    const count = await countQb.getCount();
    const listQb = this.cars.createQueryBuilder("c").leftJoinAndSelect("c.profile", "p");
    applyFreeWindow(listQb, startAt, endAt);
    applyResourceFilters(listQb, query, kinds);
    const items = await listQb
      .orderBy("c.kind")
      .addOrderBy("c.name")
      .addOrderBy("c.plate")
      .skip(offset)
      .take(pageSize)
      .getMany();
    const names = await this.locationNames();
    const ctx = await this.pricing.context();
    return {
      items: items.map((car) => {
        // Estimarea include sezoanele și reducerile pe durată, fără extra-uri (pentru ele: /rent/quote).
        const q = this.pricing.quote(ctx, car, startAt, endAt);
        return {
          ...publicResource(car, names),
          docsExpiringWarning: mandatoryDocsExpiringBy(car, end),
          estimate: { units: q.units, unit: q.unit, total: money(q.total), currency: q.currency },
        };
      }),
      total: count,
      page,
      pageSize,
      pages: Math.max(1, Math.ceil(count / pageSize)),
    };
  }

  // ───────────────────────────── Locații ─────────────────────────────

  async listLocations() {
    const rows = await this.locations.find({ order: { active: "DESC", name: "ASC" } });
    const counts = (await this.dataSource.query(
      `SELECT location_id AS id, COUNT(*) AS n FROM cars WHERE location_id IS NOT NULL GROUP BY location_id`,
    )) as Array<{ id: number; n: string }>;
    const byId = new Map(counts.map((c) => [Number(c.id), Number(c.n)]));
    return rows.map((l) => ({ ...l, active: Boolean(l.active), resources: byId.get(l.id) ?? 0 }));
  }

  async saveLocation(user: Actor, dto: SaveLocationDto, id?: number) {
    const values = {
      name: field(dto.name, "Denumire", 120),
      address: dto.address?.trim() || null,
      phone: dto.phone?.trim() || null,
      active: dto.active ?? true,
    };
    let saved: Location;
    if (id != null) {
      const row = await this.locations.findOne({ where: { id } });
      if (!row) throw new NotFoundException("Locație inexistentă.");
      saved = await this.locations.save(Object.assign(row, values));
    } else saved = await this.locations.save(this.locations.create(values));
    await this.logAudit(user, id != null ? "location.update" : "location.create", "location", saved.id, values);
    return saved;
  }

  // ───────────────────────────── Rezervări ─────────────────────────────

  async listBookings(user: Actor) {
    const manage = user.permissions.includes("bookings.manage");
    const rows = (await this.dataSource.query(
      `SELECT b.*,DATE_FORMAT(b.start,'%Y-%m-%d') AS start,DATE_FORMAT(b.finish,'%Y-%m-%d') AS finish,
        TIME_FORMAT(b.pickup_time,'%H:%i') AS pickupTime,TIME_FORMAT(b.return_time,'%H:%i') AS returnTime,
        DATE_FORMAT(b.start_at,'%Y-%m-%dT%H:%i') AS startAt,DATE_FORMAT(b.end_at,'%Y-%m-%dT%H:%i') AS endAt,
        b.total/100.0 AS amount,b.currency,b.rate_unit AS rateUnit,b.units,
        b.rent_total/100.0 AS rentAmount,b.extras_total/100.0 AS extrasAmount,b.discount_total/100.0 AS discountAmount,b.vat_total/100.0 AS vatAmount,
        c.kind,c.name,c.make,c.model,c.plate,c.location_id AS locationId,
        r.client_id AS clientId,r.creator_email AS creatorEmail,
        DATE_FORMAT(r.created_utc,'%Y-%m-%dT%H:%i:%sZ') AS createdAt,
        h.pickup_km AS pickupKm,h.pickup_fuel AS pickupFuel,h.pickup_notes AS pickupNotes,h.pickup_location AS pickupLocation,
        h.return_km AS returnKm,h.fuel_percent AS returnFuel,h.damage_notes AS returnNotes,h.return_location AS returnLocation,
        h.pickup_damage_points AS pickupDamagePoints,h.return_damage_points AS returnDamagePoints,
        DATE_FORMAT(h.pickup_utc,'%Y-%m-%dT%H:%i:%s') AS pickupAt,DATE_FORMAT(h.return_utc,'%Y-%m-%dT%H:%i:%s') AS returnAt
        FROM bookings b JOIN cars c ON c.id=b.vehicle LEFT JOIN booking_records r ON r.booking_id=b.id
        LEFT JOIN booking_handovers h ON h.booking_id=b.id WHERE ?=1 OR owner=? ORDER BY b.start_at DESC,b.id DESC`,
      [Number(manage), user.id],
    )) as Array<Record<string, unknown>>;
    // mysql2 întoarce expresiile DECIMAL ca string; le convertim ca frontendul să adune numere.
    return rows.map((row) => ({
      ...row,
      start_at: undefined,
      end_at: undefined,
      rate_unit: undefined,
      rent_total: undefined,
      extras_total: undefined,
      discount_total: undefined,
      vat_total: undefined,
      price_lines: undefined,
      priceLines: parseJson<Array<Record<string, unknown>>>(row.price_lines as string, []).map((l) => ({
        ...l,
        unitPrice: money(Number(l.unitPrice)),
        total: money(Number(l.total)),
      })),
      rentAmount: row.rentAmount == null ? null : Number(row.rentAmount),
      extrasAmount: Number(row.extrasAmount ?? 0),
      discountAmount: Number(row.discountAmount ?? 0),
      vatAmount: Number(row.vatAmount ?? 0),
      label: resourceLabel(row as { name: string; make: string; model: string; plate: string }),
      amount: Number(row.amount),
      units: Number(row.units),
      pickupDamagePoints: parseJson(row.pickupDamagePoints as string, []),
      returnDamagePoints: parseJson(row.returnDamagePoints as string, []),
    }));
  }

  /** Oferta completă (sezoane, reduceri, extra-uri, TVA) fără a rezerva. */
  async quote(user: Actor, dto: QuoteDto) {
    const car = await this.cars.findOne({ where: { id: dto.vehicle } });
    if (!car) throw new NotFoundException("Resursă inexistentă.");
    const defaults = defaultTimes(car);
    const w = rentalWindow(
      dto.from,
      dto.to,
      dto.pickupTime ?? defaults.from,
      dto.returnTime ?? defaults.to,
      car.rateUnit as RateUnit,
    );
    const discount = user.permissions.includes("bookings.manage") ? dto.discount : undefined;
    const q = this.pricing.quote(await this.pricing.context(), car, w.startAt, w.endAt, dto.extras, discount);
    return { ...publicQuote(q), startAt: w.startAt, endAt: w.endAt };
  }

  async createBooking(user: Actor, dto: CreateBookingDto) {
    const resourceId = dto.vehicle;
    if (!Number.isSafeInteger(resourceId)) throw new BadRequestException("Alege resursa.");
    let logDetails: Record<string, unknown> = {};
    const result = await this.dataSource.transaction(async (manager) => {
      const car = await manager.getRepository(Car).findOne({
        where: { id: resourceId },
        lock: { mode: "pessimistic_write" },
      });
      if (!car) throw new NotFoundException("Resursă inexistentă.");
      if (!car.active) throw new ConflictException("Resursa nu mai este activă.");
      await this.assertKindEnabled(kindOf(car.kind), manager);
      const defaults = defaultTimes(car);
      const w = rentalWindow(
        dto.from,
        dto.to,
        dto.pickupTime ?? defaults.from,
        dto.returnTime ?? defaults.to,
        car.rateUnit as RateUnit,
      );
      if (car.state === "service" || !(await this.isFree(manager, car.id, w.startAt, w.endAt)))
        throw new ConflictException("Resursa nu mai este disponibilă în intervalul ales.");
      const client = await bookingClient(manager, user, dto.clientId, dto.customer);
      if (dto.discount && !user.permissions.includes("bookings.manage"))
        throw new ForbiddenException("Doar administratorii rezervărilor pot acorda reduceri.");
      const quote = this.pricing.quote(
        await this.pricing.context(manager),
        car,
        w.startAt,
        w.endAt,
        dto.extras,
        dto.discount,
      );
      const discountTotal = (quote.durationDiscount?.amount ?? 0) + quote.manualDiscount;
      const notes = dto.notes?.trim() || null;
      const inserted = (await manager.query(
        `INSERT INTO bookings(vehicle,owner,customer,start,finish,pickup_time,return_time,start_at,end_at,total,currency,rate_unit,units,
           rent_total,extras_total,discount_total,vat_total,price_lines,notes,status)
         VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'confirmed')`,
        [
          car.id,
          user.id,
          client.name,
          w.start,
          w.end,
          w.pickupTime,
          w.returnTime,
          w.startAt,
          w.endAt,
          String(quote.total),
          quote.currency,
          quote.unit,
          quote.units,
          String(quote.rentTotal),
          String(quote.extrasTotal),
          String(discountTotal),
          String(quote.vat),
          JSON.stringify(quote.lines),
          notes,
        ],
      )) as { insertId: number };
      const bookingId = inserted.insertId;
      for (const line of quote.lines.filter((l) => l.type === "extra"))
        await manager.query(
          `INSERT INTO booking_extras(booking_id,extra_id,name,qty,unit_price,charge,total) VALUES(?,?,?,?,?,?,?)`,
          [bookingId, line.extraId, line.label, line.qty, line.unitPrice, line.charge, String(line.total)],
        );
      await manager.query(
        `INSERT INTO booking_records(booking_id,client_id,creator_email,created_utc) VALUES(?,?,?,UTC_TIMESTAMP(3))`,
        [bookingId, client.id, user.email],
      );
      logDetails = {
        vehicle: resourceLabel(car),
        kind: car.kind,
        client: client.name,
        startAt: w.startAt,
        endAt: w.endAt,
        units: quote.units,
        unit: quote.unit,
        extras: quote.lines.filter((l) => l.type === "extra").map((l) => `${l.label} ×${l.qty}`),
        discount: money(discountTotal),
        total: money(quote.total),
        currency: quote.currency,
      };
      return { id: bookingId };
    });
    await this.logAudit(user, "booking.create", "booking", result.id, logDetails);
    return result;
  }

  /** Verifică disponibilitatea în interiorul tranzacției (resursa e deja blocată pentru scriere). */
  private async isFree(manager: EntityManager, resourceId: number, startAt: string, endAt: string, exceptBooking?: number) {
    const rows = (await manager.query(
      `SELECT 1 FROM bookings WHERE vehicle=? AND id<>? AND (
          (status IN ('confirmed','active') AND start_at < ? AND end_at > ?)
          OR (status='active' AND end_at <= ?))
       UNION ALL
       SELECT 1 FROM vehicle_blocks WHERE vehicle_id=? AND TIMESTAMP(from_date) < ? AND TIMESTAMP(to_date) > ?
       LIMIT 1`,
      [resourceId, exceptBooking ?? 0, endAt, startAt, now(), resourceId, endAt, startAt],
    )) as unknown[];
    return rows.length === 0;
  }

  private handoverValues(kind: Kind, details: HandoverDetailsDto | undefined, label: string) {
    const notes = typeof details?.notes === "string" ? details.notes.trim() : "";
    const location = typeof details?.location === "string" ? details.location.trim() : "";
    const effectiveAt = effectiveDate(details?.effectiveAt, label);
    let km: number | null = null,
      fuel: number | null = null;
    if (kind === "vehicle") {
      km = Math.trunc(Number(details?.km));
      fuel = Math.trunc(Number(details?.fuel));
      if (!Number.isSafeInteger(km) || km < 0 || km > 5000000) throw new BadRequestException("Kilometraj invalid.");
      if (!Number.isSafeInteger(fuel) || fuel < 0 || fuel > 100)
        throw new BadRequestException("Nivel de combustibil invalid.");
    } else if (kind === "equipment") {
      // La utilaje `km` este contorul de ore; opțional.
      if (details?.km != null) {
        km = Math.trunc(Number(details.km));
        if (!Number.isSafeInteger(km) || km < 0 || km > 10000000)
          throw new BadRequestException("Contor de ore invalid.");
      }
      if (details?.fuel != null) {
        fuel = Math.trunc(Number(details.fuel));
        if (!Number.isSafeInteger(fuel) || fuel < 0 || fuel > 100)
          throw new BadRequestException("Nivel de combustibil invalid.");
      }
    }
    if (notes.length > 1000) throw new BadRequestException("Observațiile sunt prea lungi.");
    if (location.length > 200) throw new BadRequestException("Locația este prea lungă.");
    const damagePoints = details?.damagePoints?.length ? JSON.stringify(details.damagePoints) : null;
    return { km, fuel, notes: notes || null, location: location || null, effectiveAt, damagePoints };
  }

  async changeBookingStatus(user: Actor, bookingId: number, dto: ChangeBookingStatusDto) {
    const manage = user.permissions.includes("bookings.manage");
    const refs = (await this.dataSource.query(`SELECT vehicle FROM bookings WHERE id=?`, [bookingId])) as Array<{
      vehicle: number;
    }>;
    if (!refs[0]) throw new NotFoundException();
    let logAction = "";
    let logDetails: Record<string, unknown> = {};
    const result = await this.dataSource.transaction(async (manager) => {
      const carRepo = manager.getRepository(Car);
      const car = await carRepo.findOne({ where: { id: refs[0].vehicle }, lock: { mode: "pessimistic_write" } });
      if (!car) throw new NotFoundException();
      const kind = car.kind as Kind;
      const rows = (await manager.query(
        `SELECT id,vehicle,owner,status,DATE_FORMAT(start,'%Y-%m-%d') AS start,DATE_FORMAT(finish,'%Y-%m-%d') AS finish,
           DATE_FORMAT(start_at,'%Y-%m-%d %H:%i:%s') AS startAt,DATE_FORMAT(end_at,'%Y-%m-%d %H:%i:%s') AS endAt
         FROM bookings WHERE id=? FOR UPDATE`,
        [bookingId],
      )) as BookingWindowRow[];
      const row = rows[0];
      if (!row) throw new NotFoundException();
      if (!manage && (Number(row.owner) !== user.id || dto.status !== "cancelled")) throw new ForbiddenException();
      const cancel = row.status === "confirmed" && dto.status === "cancelled";
      const pickup =
        manage && row.status === "confirmed" && dto.status === "active" && row.start <= today() && now() < row.endAt;
      const drop = manage && row.status === "active" && dto.status === "returned";
      const noShow = manage && row.status === "confirmed" && dto.status === "no_show";
      const complete = manage && row.status === "returned" && dto.status === "completed";
      if (!cancel && !pickup && !drop && !noShow && !complete)
        throw new ConflictException("Tranziție indisponibilă pentru această rezervare.");
      const label = resourceLabel(car);
      if (cancel || noShow || complete) {
        logAction = cancel ? "booking.cancel" : noShow ? "booking.no_show" : "booking.complete";
        logDetails = { vehicle: label, period: `${row.startAt} – ${row.endAt}` };
      }
      if (pickup) {
        const activeOther = (await manager.query(
          `SELECT id FROM bookings WHERE vehicle=? AND status='active' AND id<>? LIMIT 1`,
          [car.id, row.id],
        )) as unknown[];
        if (activeOther.length || car.state === "service")
          throw new ConflictException("Resursa nu poate fi predată acum.");
        const h = this.handoverValues(kind, dto.pickupDetails, "Data predării");
        await manager.query(
          `INSERT INTO booking_handovers(booking_id,pickup_utc,pickup_km,pickup_fuel,pickup_notes,pickup_location,pickup_damage_points) VALUES(?,?,?,?,?,?,?)
          ON DUPLICATE KEY UPDATE pickup_utc=VALUES(pickup_utc),pickup_km=VALUES(pickup_km),pickup_fuel=VALUES(pickup_fuel),
          pickup_notes=VALUES(pickup_notes),pickup_location=VALUES(pickup_location),pickup_damage_points=VALUES(pickup_damage_points)`,
          [row.id, h.effectiveAt, h.km, h.fuel, h.notes, h.location, h.damagePoints],
        );
        logAction = "booking.handover";
        logDetails = { vehicle: label, km: h.km, fuel: h.fuel, notes: h.notes, location: h.location, effectiveAt: h.effectiveAt };
      }
      if (drop) {
        const h = this.handoverValues(kind, dto.returnDetails, "Data returnării");
        const pickupRows = (await manager.query(
          `SELECT pickup_km AS pickupKm FROM booking_handovers WHERE booking_id=? LIMIT 1`,
          [row.id],
        )) as Array<{ pickupKm: number | null }>;
        const pickupKm = pickupRows[0]?.pickupKm;
        if (h.km != null && pickupKm != null && h.km < Number(pickupKm))
          throw new BadRequestException(
            kind === "equipment"
              ? "Contorul de ore la returnare nu poate fi mai mic decât cel de la predare."
              : "Kilometrajul la returnare nu poate fi mai mic decât cel de la predare.",
          );
        await manager.query(
          `INSERT INTO booking_handovers(booking_id,return_utc,return_km,fuel_percent,damage_notes,return_location,return_damage_points)
          VALUES(?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE return_utc=VALUES(return_utc),return_km=VALUES(return_km),
          fuel_percent=VALUES(fuel_percent),damage_notes=VALUES(damage_notes),return_location=VALUES(return_location),
          return_damage_points=VALUES(return_damage_points)`,
          [row.id, h.effectiveAt, h.km, h.fuel, h.notes, h.location, h.damagePoints],
        );
        // După returnare resursa intră în verificare (la apartamente: curățenie).
        car.state = "inspection";
        if (kind === "equipment" && h.km != null) {
          const attrs = parseJson<Record<string, unknown>>(car.attributes, {});
          car.attributes = JSON.stringify({ ...attrs, hoursMeter: h.km });
        }
        await carRepo.save(car);
        if (kind === "vehicle") {
          const profileRepo = manager.getRepository(CarProfile);
          let profile = await profileRepo.findOne({ where: { vehicleId: car.id } });
          if (!profile) profile = profileRepo.create({ vehicleId: car.id });
          profile.mileage = h.km;
          await profileRepo.save(profile);
        }
        logAction = "booking.return";
        logDetails = {
          vehicle: label,
          km: h.km,
          fuel: h.fuel,
          notes: h.notes,
          location: h.location,
          effectiveAt: h.effectiveAt,
          pickupKm: pickupKm != null ? Number(pickupKm) : null,
        };
      }
      await manager.query(`UPDATE bookings SET status=? WHERE id=?`, [dto.status, row.id]);
      return { ok: true };
    });
    await this.logAudit(user, logAction, "booking", bookingId, logDetails);
    return result;
  }

  // ───────────────────────────── Calendar ─────────────────────────────

  async calendar(user: Actor, q: CalendarQueryDto) {
    const from = isoDay(q.from),
      to = isoDay(q.to);
    const days = (Date.parse(to) - Date.parse(from)) / 86400_000;
    if (days < 1 || days > 93) throw new BadRequestException("Intervalul calendarului trebuie să fie între 1 și 93 de zile.");
    const fromAt = `${from} 00:00:00`,
      toAt = `${to} 00:00:00`;
    const where: string[] = ["c.active=1", "c.kind IN (?)"];
    const params: unknown[] = [await this.enabledKinds()];
    if (q.kind) {
      where.push("c.kind=?");
      params.push(q.kind);
    }
    if (q.locationId) {
      where.push("c.location_id=?");
      params.push(q.locationId);
    }
    const resources = (await this.dataSource.query(
      `SELECT c.id,c.kind,c.name,c.make,c.model,c.plate,c.state,c.location_id AS locationId,c.rate_unit AS rateUnit
       FROM cars c WHERE ${where.join(" AND ")} ORDER BY c.kind,c.name,c.plate`,
      params,
    )) as Array<Record<string, unknown>>;
    const ids = resources.map((r) => Number(r.id));
    if (!ids.length) return { from, to, resources: [], bookings: [], blocks: [] };
    // Fără bookings.manage sau fleet.view: numele altor clienți nu se afișează.
    const seeAll = user.permissions.includes("bookings.manage") || user.permissions.includes("fleet.view");
    const bookings = (await this.dataSource.query(
      `SELECT b.id,b.vehicle,b.status,b.customer,b.owner,b.total/100.0 AS amount,b.currency,
         DATE_FORMAT(b.start_at,'%Y-%m-%dT%H:%i') AS startAt,DATE_FORMAT(b.end_at,'%Y-%m-%dT%H:%i') AS endAt
       FROM bookings b WHERE b.vehicle IN (?) AND b.status IN ('confirmed','active','returned','completed')
         AND b.start_at < ? AND b.end_at > ? ORDER BY b.start_at`,
      [ids, toAt, fromAt],
    )) as Array<Record<string, unknown>>;
    const blocks = (await this.dataSource.query(
      `SELECT id,vehicle_id AS vehicle,DATE_FORMAT(from_date,'%Y-%m-%d') AS \`from\`,DATE_FORMAT(to_date,'%Y-%m-%d') AS \`to\`,reason
       FROM vehicle_blocks WHERE vehicle_id IN (?) AND from_date < ? AND to_date > ?`,
      [ids, to, from],
    )) as Array<Record<string, unknown>>;
    return {
      from,
      to,
      resources: resources.map((r) => ({
        id: Number(r.id),
        kind: r.kind,
        label: resourceLabel(r as { name: string; make: string; model: string; plate: string }),
        state: r.state,
        locationId: r.locationId,
        rateUnit: r.rateUnit,
      })),
      bookings: bookings.map((b) => {
        const mine = Number(b.owner) === user.id;
        return {
          id: Number(b.id),
          vehicle: Number(b.vehicle),
          status: b.status,
          startAt: b.startAt,
          endAt: b.endAt,
          customer: seeAll || mine ? b.customer : null,
          amount: seeAll || mine ? Number(b.amount) : null,
          currency: b.currency,
          mine,
        };
      }),
      blocks: blocks.map((b) => ({ ...b, id: Number(b.id), vehicle: Number(b.vehicle) })),
    };
  }

  /** Mută o rezervare confirmată (alt interval / altă resursă), cu verificarea disponibilității și preț recalculat. */
  async reschedule(user: Actor, bookingId: number, dto: RescheduleBookingDto) {
    const refs = (await this.dataSource.query(`SELECT vehicle FROM bookings WHERE id=?`, [bookingId])) as Array<{ vehicle: number }>;
    if (!refs[0]) throw new NotFoundException("Rezervare inexistentă.");
    const target = dto.vehicle ?? Number(refs[0].vehicle);
    // Blocăm ambele resurse în ordinea ID-urilor, ca două mutări simultane să nu se blocheze reciproc.
    const lockIds = [...new Set([Number(refs[0].vehicle), target])].sort((a, b) => a - b);
    let log: Record<string, unknown> = {};
    const result = await this.dataSource.transaction(async (manager) => {
      const carRepo = manager.getRepository(Car);
      const locked: Car[] = [];
      for (const id of lockIds) {
        const c = await carRepo.findOne({ where: { id }, lock: { mode: "pessimistic_write" } });
        if (!c) throw new NotFoundException("Resursă inexistentă.");
        locked.push(c);
      }
      const car = locked.find((c) => c.id === target)!;
      const source = locked.find((c) => c.id === Number(refs[0].vehicle))!;
      if (source.kind !== car.kind)
        throw new ConflictException("Rezervarea se poate muta doar pe o resursă de același tip.");
      const rows = (await manager.query(
        `SELECT id,vehicle,status,price_lines AS priceLines,TIME_FORMAT(pickup_time,'%H:%i') AS pickupTime,TIME_FORMAT(return_time,'%H:%i') AS returnTime
         FROM bookings WHERE id=? FOR UPDATE`,
        [bookingId],
      )) as Array<{ id: number; vehicle: number; status: string; priceLines: string | null; pickupTime: string; returnTime: string }>;
      const row = rows[0];
      if (row.status !== "confirmed") throw new ConflictException("Doar rezervările confirmate (nepredate) se pot muta.");
      if (!car.active || car.state === "service") throw new ConflictException("Resursa aleasă nu este disponibilă.");
      const w = rentalWindow(
        dto.from,
        dto.to,
        dto.pickupTime ?? row.pickupTime,
        dto.returnTime ?? row.returnTime,
        car.rateUnit as RateUnit,
      );
      if (!(await this.isFree(manager, car.id, w.startAt, w.endAt, row.id)))
        throw new ConflictException("Resursa nu este liberă în noul interval.");
      // Păstrăm extra-urile și reducerea acordată manual; sezoanele și reducerile pe durată se recalculează.
      const extras = (await manager.query(`SELECT extra_id AS id, qty FROM booking_extras WHERE booking_id=?`, [row.id])) as Array<{
        id: number;
        qty: number;
      }>;
      const oldLines = parseJson<Array<{ type: string; label: string; total: number; charge?: string; qty: number }>>(row.priceLines, []);
      const manual = -(oldLines.find((l) => l.type === "discount" && l.label === "Reducere acordată")?.total ?? 0);
      const ctx = await this.pricing.context(manager);
      // Extra-urile „pe unitate” au cantitatea salvată deja înmulțită cu unitățile; refacem cantitatea de bază.
      const perUnit = new Set(ctx.extras.filter((e) => e.charge === "unit").map((e) => e.id));
      const oldUnits = Math.max(1, Number(oldLines.filter((l) => l.type === "rent").reduce((a, l) => a + l.qty, 0)) || 1);
      const selected = extras.map((e) => ({ id: Number(e.id), qty: perUnit.has(Number(e.id)) ? Math.max(1, Math.round(e.qty / oldUnits)) : Number(e.qty) }));
      const quote = this.pricing.quote(ctx, car, w.startAt, w.endAt, selected, manual ? manual / 100 : undefined);
      if (dto.dryRun) return { dryRun: true, ...publicQuote(quote), startAt: w.startAt, endAt: w.endAt };
      const discountTotal = (quote.durationDiscount?.amount ?? 0) + quote.manualDiscount;
      await manager.query(
        `UPDATE bookings SET vehicle=?,start=?,finish=?,pickup_time=?,return_time=?,start_at=?,end_at=?,total=?,currency=?,rate_unit=?,units=?,
           rent_total=?,extras_total=?,discount_total=?,vat_total=?,price_lines=? WHERE id=?`,
        [
          car.id,
          w.start,
          w.end,
          w.pickupTime,
          w.returnTime,
          w.startAt,
          w.endAt,
          String(quote.total),
          quote.currency,
          quote.unit,
          quote.units,
          String(quote.rentTotal),
          String(quote.extrasTotal),
          String(discountTotal),
          String(quote.vat),
          JSON.stringify(quote.lines),
          row.id,
        ],
      );
      await manager.query(`DELETE FROM booking_extras WHERE booking_id=?`, [row.id]);
      for (const line of quote.lines.filter((l) => l.type === "extra"))
        await manager.query(
          `INSERT INTO booking_extras(booking_id,extra_id,name,qty,unit_price,charge,total) VALUES(?,?,?,?,?,?,?)`,
          [row.id, line.extraId, line.label, line.qty, line.unitPrice, line.charge, String(line.total)],
        );
      log = { vehicle: resourceLabel(car), fromVehicle: Number(row.vehicle), startAt: w.startAt, endAt: w.endAt, total: money(quote.total), currency: quote.currency };
      return { ok: true, total: money(quote.total), currency: quote.currency };
    });
    if (!dto.dryRun) await this.logAudit(user, "booking.reschedule", "booking", bookingId, log);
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

  // ───────────────────────────── Blocaje ─────────────────────────────

  async listVehicleBlocks(query: ListVehicleBlocksQueryDto) {
    const where = query.vehicleId ? { vehicleId: query.vehicleId } : {};
    const blocks = await this.vehicleBlocks.find({ where, order: { fromDate: "DESC" } });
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
    if (to <= from) throw new BadRequestException("Data de sfârșit trebuie să fie după data de început.");
    const car = await this.cars.findOne({ where: { id: dto.vehicleId } });
    if (!car) throw new NotFoundException("Resursă inexistentă.");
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
      vehicle: resourceLabel(car),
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
      vehicle: car ? resourceLabel(car) : undefined,
      from: block.fromDate,
      to: block.toDate,
      reason: block.reason,
    });
    return { ok: true };
  }
}
