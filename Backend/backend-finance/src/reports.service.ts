import { BadRequestException, Injectable } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { today } from "./domain";
import { FinanceService } from "./finance.service";
import { RatesService } from "./rates.service";

const major = (minor: number) => Math.round(minor) / 100;
const minutes = (a: string, b: string) => (Date.parse(b.replace(" ", "T") + "Z") - Date.parse(a.replace(" ", "T") + "Z")) / 60000;
const addMonths = (date: string, n: number) => {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
};

type BookingRow = {
  id: number;
  vehicle: number;
  status: string;
  total: string;
  currency: string;
  startAt: string;
  endAt: string;
};
type ResourceRow = { id: number; kind: string; label: string; locationId: number | null; active: number };

/**
 * Rapoarte în RON. Venitul unei rezervări se repartizează proporțional cu timpul petrecut în perioadă
 * (o lună de apartament care traversează două luni contează în ambele), la cursul BNR din ziua începerii.
 */
@Injectable()
export class ReportsService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly rates: RatesService,
    private readonly finance: FinanceService,
  ) {}

  private period(from: string, to: string) {
    if (to <= from) throw new BadRequestException("Perioada este invalidă.");
    if (minutes(from + " 00:00:00", to + " 00:00:00") > 366 * 3 * 1440)
      throw new BadRequestException("Perioada maximă este de 3 ani.");
    return { fromAt: `${from} 00:00:00`, toAt: `${to} 00:00:00` };
  }

  /** Cursuri memorate pe durata unui raport. */
  private rateCache() {
    const cache = new Map<string, Promise<number>>();
    return (currency: string, date: string) => {
      if (currency === "RON") return Promise.resolve(1);
      const key = `${currency}:${date}`;
      if (!cache.has(key)) cache.set(key, this.rates.rateFor(currency, date).then((r) => r.rate));
      return cache.get(key)!;
    };
  }

  private async bookingsIn(fromAt: string, toAt: string) {
    return (await this.dataSource.query(
      `SELECT id,vehicle,status,total,currency,
         DATE_FORMAT(start_at,'%Y-%m-%d %H:%i:%s') AS startAt,DATE_FORMAT(end_at,'%Y-%m-%d %H:%i:%s') AS endAt
       FROM bookings WHERE status NOT IN ('cancelled','no_show') AND start_at < ? AND end_at > ?`,
      [toAt, fromAt],
    )) as BookingRow[];
  }

  private async resources(kind?: string) {
    return (await this.dataSource.query(
      `SELECT id,kind,location_id AS locationId,active,
         TRIM(CONCAT(COALESCE(NULLIF(name,''),CONCAT(COALESCE(make,''),' ',COALESCE(model,''))),IF(plate IS NULL OR plate='','',CONCAT(' · ',plate)))) AS label
       FROM cars ${kind ? "WHERE kind=?" : ""} ORDER BY kind,label`,
      kind ? [kind] : [],
    )) as ResourceRow[];
  }

  /** Venit (RON, subunități) și minute ocupate pe resursă în [fromAt, toAt). */
  private async allocate(fromAt: string, toAt: string) {
    const rate = this.rateCache();
    const byResource = new Map<number, { revenue: number; minutes: number; bookings: number }>();
    for (const b of await this.bookingsIn(fromAt, toAt)) {
      const total = minutes(b.startAt, b.endAt);
      if (total <= 0) continue;
      const overlap = minutes(b.startAt > fromAt ? b.startAt : fromAt, b.endAt < toAt ? b.endAt : toAt);
      if (overlap <= 0) continue;
      const ron = Number(b.total) * (await rate(b.currency, b.startAt.slice(0, 10)));
      const acc = byResource.get(b.vehicle) ?? { revenue: 0, minutes: 0, bookings: 0 };
      acc.revenue += (ron * overlap) / total;
      acc.minutes += overlap;
      acc.bookings += 1;
      byResource.set(b.vehicle, acc);
    }
    return byResource;
  }

  private async costs(from: string, to: string) {
    const rows = (await this.dataSource.query(
      `SELECT vehicle_id AS id, SUM(cost) AS cost FROM (
         SELECT vehicle_id, COALESCE(cost,0) AS cost FROM maintenance_records WHERE performed_at >= ? AND performed_at < ?
         UNION ALL
         SELECT vehicle_id, COALESCE(cost,0) AS cost FROM damage_reports WHERE reported_at >= ? AND reported_at < ?
       ) x GROUP BY vehicle_id`,
      [from, to, from, to],
    ).catch(() => [])) as Array<{ id: number; cost: string }>;
    return new Map(rows.map((r) => [Number(r.id), Number(r.cost)]));
  }

  /** Venit, grad de ocupare și costuri pe fiecare resursă, plus totaluri pe tip. */
  async resourcesReport(from: string, to: string, kind?: string) {
    const { fromAt, toAt } = this.period(from, to);
    const periodMinutes = minutes(fromAt, toAt);
    const [alloc, costs, resources] = await Promise.all([this.allocate(fromAt, toAt), this.costs(from, to), this.resources(kind)]);
    const rows = resources.map((r) => {
      const a = alloc.get(r.id) ?? { revenue: 0, minutes: 0, bookings: 0 };
      const cost = costs.get(r.id) ?? 0;
      return {
        id: r.id,
        kind: r.kind,
        label: r.label,
        active: Boolean(r.active),
        bookings: a.bookings,
        revenue: major(a.revenue),
        costs: major(cost),
        profit: major(a.revenue - cost),
        occupancy: Math.min(1, a.minutes / periodMinutes),
      };
    });
    const byKind: Record<string, { revenue: number; costs: number; profit: number; occupancy: number; resources: number }> = {};
    for (const r of rows) {
      const k = (byKind[r.kind] ??= { revenue: 0, costs: 0, profit: 0, occupancy: 0, resources: 0 });
      k.revenue += r.revenue;
      k.costs += r.costs;
      k.profit += r.profit;
      k.occupancy += r.occupancy;
      k.resources += 1;
    }
    for (const k of Object.values(byKind)) {
      k.occupancy = k.resources ? k.occupancy / k.resources : 0;
      k.revenue = Math.round(k.revenue * 100) / 100;
      k.costs = Math.round(k.costs * 100) / 100;
      k.profit = Math.round(k.profit * 100) / 100;
    }
    const totals = rows.reduce(
      (acc, r) => ({ revenue: acc.revenue + r.revenue, costs: acc.costs + r.costs, profit: acc.profit + r.profit }),
      { revenue: 0, costs: 0, profit: 0 },
    );
    return {
      from,
      to,
      currency: "RON",
      totals: {
        revenue: Math.round(totals.revenue * 100) / 100,
        costs: Math.round(totals.costs * 100) / 100,
        profit: Math.round(totals.profit * 100) / 100,
        occupancy: rows.length ? rows.reduce((a, r) => a + r.occupancy, 0) / rows.length : 0,
      },
      byKind,
      rows,
    };
  }

  /** Venit și încasări pe ultimele `months` luni (RON). */
  async monthly(months = 12, kind?: string) {
    const n = Math.min(36, Math.max(1, Math.trunc(months)));
    const firstOfThisMonth = today().slice(0, 8) + "01";
    const start = addMonths(firstOfThisMonth, -(n - 1));
    const kindIds = kind ? new Set((await this.resources(kind)).map((r) => r.id)) : null;
    const series: Array<{ month: string; revenue: number; collected: number; occupancy: number }> = [];
    const resourceCount = kindIds ? kindIds.size : (await this.resources()).filter((r) => r.active).length;
    for (let i = 0; i < n; i++) {
      const from = addMonths(start, i);
      const to = addMonths(start, i + 1);
      const alloc = await this.allocate(`${from} 00:00:00`, `${to} 00:00:00`);
      let revenue = 0,
        busy = 0;
      for (const [id, a] of alloc) {
        if (kindIds && !kindIds.has(id)) continue;
        revenue += a.revenue;
        busy += a.minutes;
      }
      const [cash] = (await this.dataSource.query(
        `SELECT COALESCE(SUM(CASE WHEN p.kind='payment' THEN p.amount_ron WHEN p.kind='refund' THEN -p.amount_ron WHEN p.kind='deposit_retain' THEN p.amount_ron END),0) AS v
         FROM payments p ${kind ? "JOIN bookings b ON b.id=p.booking_id JOIN cars c ON c.id=b.vehicle AND c.kind=?" : ""}
         WHERE p.voided_at IS NULL AND p.paid_at >= ? AND p.paid_at < ?`,
        kind ? [kind, from, to] : [from, to],
      )) as Array<{ v: string }>;
      const capacity = resourceCount * minutes(`${from} 00:00:00`, `${to} 00:00:00`);
      series.push({
        month: from.slice(0, 7),
        revenue: major(revenue),
        collected: major(Number(cash.v)),
        occupancy: capacity ? Math.min(1, busy / capacity) : 0,
      });
    }
    return { currency: "RON", series };
  }

  /** Restanțe și garanții, cu totaluri convertite în RON la cursul de azi. */
  async receivables() {
    const rows = await this.finance.outstanding();
    const rate = this.rateCache();
    let balanceRon = 0,
      overdueRon = 0,
      depositsRon = 0;
    for (const r of rows) {
      const k = await rate(r.currency, today());
      balanceRon += Math.max(0, r.balance) * k;
      if (r.overdue) overdueRon += Math.max(0, r.balance) * k;
      depositsRon += r.deposit * k;
    }
    return {
      rows,
      totals: {
        balanceRon: Math.round(balanceRon * 100) / 100,
        overdueRon: Math.round(overdueRon * 100) / 100,
        depositsRon: Math.round(depositsRon * 100) / 100,
      },
    };
  }
}
