import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import { DataSource, EntityManager, Repository } from "typeorm";
import { Actor, field, isoDay } from "./domain";
import { SaveDurationDiscountDto, SaveExtraDto, SavePriceRuleDto } from "./dto/pricing.dto";
import { Car } from "./entities/car.entity";
import { DurationDiscount, PriceRule, RentalExtra } from "./entities/pricing.entity";
import { computeQuote, type Quote } from "./pricing";

const minor = (value: number) => Math.round(Number(value) * 100);
const major = (value: number | string) => Number(value) / 100;

/** Oferta în format public (sume în unități monetare, nu subunități). */
export function publicQuote(q: Quote) {
  return {
    currency: q.currency,
    unit: q.unit,
    units: q.units,
    lines: q.lines.map((l) => ({ ...l, unitPrice: major(l.unitPrice), total: major(l.total) })),
    rentTotal: major(q.rentTotal),
    durationDiscount: q.durationDiscount
      ? { percent: q.durationDiscount.percent, amount: major(q.durationDiscount.amount) }
      : null,
    extrasTotal: major(q.extrasTotal),
    manualDiscount: major(q.manualDiscount),
    total: major(q.total),
    net: major(q.net),
    vat: major(q.vat),
    pricesIncludeVat: q.pricesIncludeVat,
  };
}

@Injectable()
export class PricingService {
  constructor(
    @InjectRepository(PriceRule) private readonly rules: Repository<PriceRule>,
    @InjectRepository(DurationDiscount) private readonly discounts: Repository<DurationDiscount>,
    @InjectRepository(RentalExtra) private readonly extras: Repository<RentalExtra>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  private async audit(user: Actor, action: string, id: number, details: Record<string, unknown>) {
    try {
      await this.dataSource.query(
        `INSERT INTO audit_log(actor_id, actor_email, action, entity_type, entity_id, details, created_at)
         VALUES (?, ?, ?, 'pricing', ?, ?, UTC_TIMESTAMP(3))`,
        [user.id, user.email, action, String(id), JSON.stringify(details)],
      );
    } catch {}
  }

  /** Regulile active, o singură dată pe cerere (sunt puține; se filtrează în memorie). */
  async context(manager?: EntityManager) {
    const m = manager ?? this.dataSource.manager;
    const [rules, discounts, extras] = await Promise.all([
      m.getRepository(PriceRule).find({ where: { active: true } }),
      m.getRepository(DurationDiscount).find({ where: { active: true } }),
      m.getRepository(RentalExtra).find(),
    ]);
    return { rules, discounts, extras };
  }

  quote(
    ctx: Awaited<ReturnType<PricingService["context"]>>,
    car: Car,
    startAt: string,
    endAt: string,
    selectedExtras?: { id: number; qty: number }[],
    manualDiscount?: number,
  ) {
    return computeQuote({
      resource: {
        id: car.id,
        kind: car.kind,
        rate: car.rate,
        rateUnit: car.rateUnit,
        currency: car.currency,
        vatRate: car.vatRate,
        pricesIncludeVat: Boolean(car.pricesIncludeVat),
      },
      startAt,
      endAt,
      rules: ctx.rules,
      discounts: ctx.discounts,
      extrasCatalog: ctx.extras,
      selectedExtras,
      manualDiscount: manualDiscount != null ? minor(manualDiscount) : undefined,
    });
  }

  // ─────────────── Reguli de preț (sezoane, weekend etc.) ───────────────

  async listRules() {
    const rows = await this.rules.find({ order: { active: "DESC", fromDate: "ASC", id: "ASC" } });
    return rows.map((r) => ({
      ...r,
      active: Boolean(r.active),
      daysOfWeek: r.daysOfWeek ? r.daysOfWeek.split(",").map(Number) : null,
      value: r.mode === "fixed" ? major(r.value) : r.value,
    }));
  }

  private async scope(resourceId?: number | null, kind?: string | null) {
    if (resourceId && kind) throw new BadRequestException("Alege fie o resursă, fie un tip, nu amândouă.");
    if (resourceId && !(await this.dataSource.getRepository(Car).exist({ where: { id: resourceId } })))
      throw new BadRequestException("Resursă inexistentă.");
    return { resourceId: resourceId ?? null, kind: kind ?? null };
  }

  async saveRule(user: Actor, dto: SavePriceRuleDto, id?: number) {
    const fromDate = dto.fromDate ? isoDay(dto.fromDate) : null;
    const toDate = dto.toDate ? isoDay(dto.toDate) : null;
    if (fromDate && toDate && toDate < fromDate)
      throw new BadRequestException("Data de sfârșit trebuie să fie după cea de început.");
    let value: number;
    if (dto.mode === "fixed") {
      value = minor(dto.value);
      if (!Number.isSafeInteger(value) || value < 0 || value > 100000000) throw new BadRequestException("Preț invalid.");
    } else {
      value = Math.round(dto.value);
      if (value < -90 || value > 500) throw new BadRequestException("Procentul trebuie să fie între -90 și 500.");
    }
    const values = {
      name: field(dto.name, "Denumire", 120),
      ...(await this.scope(dto.resourceId, dto.kind)),
      fromDate,
      toDate,
      daysOfWeek: dto.daysOfWeek?.length ? [...new Set(dto.daysOfWeek)].sort().join(",") : null,
      mode: dto.mode,
      value,
      priority: dto.priority ?? 0,
      active: dto.active ?? true,
    };
    let row: PriceRule;
    if (id != null) {
      const existing = await this.rules.findOne({ where: { id } });
      if (!existing) throw new NotFoundException("Regulă inexistentă.");
      row = await this.rules.save(Object.assign(existing, values));
    } else row = await this.rules.save(this.rules.create(values));
    await this.audit(user, id != null ? "price_rule.update" : "price_rule.create", row.id, values);
    return { id: row.id };
  }

  async deleteRule(user: Actor, id: number) {
    const row = await this.rules.findOne({ where: { id } });
    if (!row) throw new NotFoundException("Regulă inexistentă.");
    await this.rules.delete(id);
    await this.audit(user, "price_rule.delete", id, { name: row.name });
    return { ok: true };
  }

  // ─────────────── Reduceri pe durată ───────────────

  async listDiscounts() {
    const rows = await this.discounts.find({ order: { minUnits: "ASC" } });
    return rows.map((r) => ({ ...r, active: Boolean(r.active) }));
  }

  async saveDiscount(user: Actor, dto: SaveDurationDiscountDto, id?: number) {
    const values = {
      ...(await this.scope(dto.resourceId, dto.kind)),
      minUnits: dto.minUnits,
      percent: dto.percent,
      active: dto.active ?? true,
    };
    let row: DurationDiscount;
    if (id != null) {
      const existing = await this.discounts.findOne({ where: { id } });
      if (!existing) throw new NotFoundException("Reducere inexistentă.");
      row = await this.discounts.save(Object.assign(existing, values));
    } else row = await this.discounts.save(this.discounts.create(values));
    await this.audit(user, id != null ? "discount.update" : "discount.create", row.id, values);
    return { id: row.id };
  }

  async deleteDiscount(user: Actor, id: number) {
    const row = await this.discounts.findOne({ where: { id } });
    if (!row) throw new NotFoundException("Reducere inexistentă.");
    await this.discounts.delete(id);
    await this.audit(user, "discount.delete", id, { minUnits: row.minUnits, percent: row.percent });
    return { ok: true };
  }

  // ─────────────── Servicii suplimentare ───────────────

  async listExtras(kind?: string, currency?: string) {
    const rows = await this.extras.find({ order: { active: "DESC", name: "ASC" } });
    return rows
      .filter((e) => (!kind || !e.kind || e.kind === kind) && (!currency || e.currency === currency))
      .map((e) => ({ ...e, active: Boolean(e.active), price: major(e.price) }));
  }

  async saveExtra(user: Actor, dto: SaveExtraDto, id?: number) {
    const price = minor(dto.price);
    if (!Number.isSafeInteger(price) || price < 0 || price > 100000000) throw new BadRequestException("Preț invalid.");
    const values = {
      name: field(dto.name, "Denumire", 120),
      kind: dto.kind ?? null,
      price,
      currency: dto.currency,
      charge: dto.charge,
      vatRate: dto.vatRate ?? 21,
      maxQty: dto.maxQty ?? 1,
      active: dto.active ?? true,
    };
    let row: RentalExtra;
    if (id != null) {
      const existing = await this.extras.findOne({ where: { id } });
      if (!existing) throw new NotFoundException("Serviciu inexistent.");
      row = await this.extras.save(Object.assign(existing, values));
    } else row = await this.extras.save(this.extras.create(values));
    await this.audit(user, id != null ? "extra.update" : "extra.create", row.id, values);
    return { id: row.id };
  }
}
