import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource, EntityManager } from "typeorm";
import { Actor, now } from "./domain";
import { CreatePaymentDto, ListPaymentsQueryDto } from "./dto";
import { RatesService } from "./rates.service";

const major = (minor: number | string | null | undefined) => (minor == null ? 0 : Number(minor) / 100);

type BookingRow = {
  id: number;
  total: string;
  currency: string;
  status: string;
  customer: string;
  clientId: number | null;
  label: string;
  startAt: string;
  endAt: string;
};

type Totals = { paid: number; refunded: number; depositHeld: number; depositReleased: number; depositRetained: number };

const BOOKING_SQL = `SELECT b.id,b.total,b.currency,b.status,b.customer,r.client_id AS clientId,
    TRIM(CONCAT(COALESCE(NULLIF(c.name,''),CONCAT(COALESCE(c.make,''),' ',COALESCE(c.model,''))),IF(c.plate IS NULL OR c.plate='','',CONCAT(' · ',c.plate)))) AS label,
    DATE_FORMAT(b.start_at,'%Y-%m-%dT%H:%i') AS startAt,DATE_FORMAT(b.end_at,'%Y-%m-%dT%H:%i') AS endAt
  FROM bookings b JOIN cars c ON c.id=b.vehicle LEFT JOIN booking_records r ON r.booking_id=b.id`;

/** Sumele pe tip de mișcare, în valuta rezervării (subunități). */
const TOTALS_SQL = `SELECT
    COALESCE(SUM(CASE WHEN kind='payment' THEN amount_booking END),0) AS paid,
    COALESCE(SUM(CASE WHEN kind='refund' THEN amount_booking END),0) AS refunded,
    COALESCE(SUM(CASE WHEN kind='deposit_hold' THEN amount_booking END),0) AS depositHeld,
    COALESCE(SUM(CASE WHEN kind='deposit_release' THEN amount_booking END),0) AS depositReleased,
    COALESCE(SUM(CASE WHEN kind='deposit_retain' THEN amount_booking END),0) AS depositRetained
  FROM payments WHERE booking_id=? AND voided_at IS NULL`;

@Injectable()
export class FinanceService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly rates: RatesService,
  ) {}

  private async audit(m: EntityManager, user: Actor, action: string, id: number, details: Record<string, unknown>) {
    try {
      await m.query(
        `INSERT INTO audit_log(actor_id, actor_email, action, entity_type, entity_id, details, created_at)
         VALUES (?, ?, ?, 'payment', ?, ?, UTC_TIMESTAMP(3))`,
        [user.id, user.email, action, String(id), JSON.stringify(details)],
      );
    } catch {}
  }

  private async booking(m: EntityManager, id: number, lock = false) {
    const rows = (await m.query(`${BOOKING_SQL} WHERE b.id=?${lock ? " FOR UPDATE" : ""}`, [id])) as BookingRow[];
    if (!rows[0]) throw new NotFoundException("Rezervare inexistentă.");
    return rows[0];
  }

  private async totals(m: EntityManager, bookingId: number): Promise<Totals> {
    const [t] = (await m.query(TOTALS_SQL, [bookingId])) as Array<Record<keyof Totals, string>>;
    return {
      paid: Number(t.paid),
      refunded: Number(t.refunded),
      depositHeld: Number(t.depositHeld),
      depositReleased: Number(t.depositReleased),
      depositRetained: Number(t.depositRetained),
    };
  }

  private summary(b: BookingRow, t: Totals) {
    const due = Number(b.total);
    const net = t.paid - t.refunded;
    return {
      bookingId: b.id,
      label: b.label,
      customer: b.customer,
      clientId: b.clientId,
      status: b.status,
      startAt: b.startAt,
      endAt: b.endAt,
      currency: b.currency,
      total: major(due),
      paid: major(t.paid),
      refunded: major(t.refunded),
      balance: major(due - net),
      deposit: {
        held: major(t.depositHeld),
        released: major(t.depositReleased),
        retained: major(t.depositRetained),
        outstanding: major(t.depositHeld - t.depositReleased - t.depositRetained),
      },
    };
  }

  private publicPayment(p: Record<string, unknown>) {
    return {
      id: Number(p.id),
      bookingId: p.bookingId == null ? null : Number(p.bookingId),
      clientId: p.clientId == null ? null : Number(p.clientId),
      kind: p.kind,
      method: p.method,
      amount: major(p.amount as string),
      currency: p.currency,
      rateToRon: Number(p.rateToRon),
      amountRon: major(p.amountRon as string),
      bookingCurrency: p.bookingCurrency,
      amountBooking: p.amountBooking == null ? null : major(p.amountBooking as string),
      paidAt: p.paidAt,
      reference: p.reference,
      notes: p.notes,
      createdBy: p.createdBy,
      createdByEmail: p.createdByEmail ?? null,
      voidedAt: p.voidedAt,
      voidReason: p.voidReason,
      label: p.label ?? null,
      customer: p.customer ?? null,
    };
  }

  private paymentSelect = `SELECT p.id,p.booking_id AS bookingId,p.client_id AS clientId,p.kind,p.method,p.amount,p.currency,
      p.rate_to_ron AS rateToRon,p.amount_ron AS amountRon,p.booking_currency AS bookingCurrency,p.amount_booking AS amountBooking,
      DATE_FORMAT(p.paid_at,'%Y-%m-%dT%H:%i') AS paidAt,p.reference,p.notes,p.created_by AS createdBy,u.email AS createdByEmail,
      DATE_FORMAT(p.voided_at,'%Y-%m-%dT%H:%i') AS voidedAt,p.void_reason AS voidReason,b.customer,
      TRIM(CONCAT(COALESCE(NULLIF(c.name,''),CONCAT(COALESCE(c.make,''),' ',COALESCE(c.model,''))),IF(c.plate IS NULL OR c.plate='','',CONCAT(' · ',c.plate)))) AS label
    FROM payments p LEFT JOIN users u ON u.id=p.created_by
    LEFT JOIN bookings b ON b.id=p.booking_id LEFT JOIN cars c ON c.id=b.vehicle`;

  async bookingFinance(bookingId: number) {
    const m = this.dataSource.manager;
    const b = await this.booking(m, bookingId);
    const payments = (await m.query(`${this.paymentSelect} WHERE p.booking_id=? ORDER BY p.paid_at, p.id`, [bookingId])) as Array<
      Record<string, unknown>
    >;
    return { ...this.summary(b, await this.totals(m, bookingId)), payments: payments.map((p) => this.publicPayment(p)) };
  }

  async addPayment(user: Actor, dto: CreatePaymentDto) {
    const paidAt = dto.paidAt ? dto.paidAt.replace("T", " ") + ":00" : now();
    if (paidAt.slice(0, 10) > now().slice(0, 10)) throw new BadRequestException("Data plății nu poate fi în viitor.");
    const amount = Math.round(dto.amount * 100);
    const date = paidAt.slice(0, 10);
    const payRate = dto.rateToRon ? { rate: dto.rateToRon, source: "manual" } : await this.rates.rateFor(dto.currency, date);
    const amountRon = Math.round(amount * payRate.rate);
    if (!dto.bookingId && dto.kind !== "payment")
      throw new BadRequestException("Restituirile și garanțiile se înregistrează pe o rezervare.");
    return this.dataSource.transaction(async (m) => {
      let bookingCurrency: string | null = null;
      let amountBooking: number | null = null;
      let clientId = dto.clientId ?? null;
      if (dto.bookingId) {
        const b = await this.booking(m, dto.bookingId, true);
        clientId = clientId ?? b.clientId;
        bookingCurrency = b.currency;
        if (b.currency === dto.currency) amountBooking = amount;
        else {
          const bRate = await this.rates.rateFor(b.currency, date);
          amountBooking = Math.round(amountRon / bRate.rate);
        }
        const t = await this.totals(m, b.id);
        if (dto.kind === "refund" && amountBooking > t.paid - t.refunded)
          throw new ConflictException("Restituirea depășește suma încasată pe rezervare.");
        if (
          (dto.kind === "deposit_release" || dto.kind === "deposit_retain") &&
          amountBooking > t.depositHeld - t.depositReleased - t.depositRetained
        )
          throw new ConflictException("Suma depășește garanția rămasă pe rezervare.");
      }
      const result = (await m.query(
        `INSERT INTO payments(booking_id,client_id,kind,method,amount,currency,rate_to_ron,amount_ron,booking_currency,amount_booking,
           paid_at,reference,notes,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP(3))`,
        [
          dto.bookingId ?? null,
          clientId,
          dto.kind,
          dto.method,
          String(amount),
          dto.currency,
          payRate.rate.toFixed(6),
          String(amountRon),
          bookingCurrency,
          amountBooking == null ? null : String(amountBooking),
          paidAt,
          dto.reference?.trim() || null,
          dto.notes?.trim() || null,
          user.id,
        ],
      )) as { insertId: number };
      await this.audit(m, user, `payment.${dto.kind}`, result.insertId, {
        bookingId: dto.bookingId ?? null,
        amount: dto.amount,
        currency: dto.currency,
        method: dto.method,
        rate: payRate.rate,
      });
      return { id: result.insertId };
    });
  }

  async voidPayment(user: Actor, id: number, reason: string) {
    return this.dataSource.transaction(async (m) => {
      const rows = (await m.query(`SELECT id,booking_id AS bookingId,kind,voided_at AS voidedAt FROM payments WHERE id=? FOR UPDATE`, [
        id,
      ])) as Array<{ id: number; bookingId: number | null; kind: string; voidedAt: unknown }>;
      if (!rows[0]) throw new NotFoundException("Plată inexistentă.");
      if (rows[0].voidedAt) throw new ConflictException("Plata este deja anulată.");
      await m.query(`UPDATE payments SET voided_at=?, void_reason=? WHERE id=?`, [now(), reason.trim(), id]);
      await this.audit(m, user, "payment.void", id, { reason, bookingId: rows[0].bookingId, kind: rows[0].kind });
      return { ok: true };
    });
  }

  async listPayments(q: ListPaymentsQueryDto) {
    const where: string[] = [];
    const params: unknown[] = [];
    if (q.from) {
      where.push("p.paid_at >= ?");
      params.push(q.from);
    }
    if (q.to) {
      where.push("p.paid_at < DATE_ADD(?, INTERVAL 1 DAY)");
      params.push(q.to);
    }
    if (q.method) {
      where.push("p.method = ?");
      params.push(q.method);
    }
    if (q.kind) {
      where.push("p.kind = ?");
      params.push(q.kind);
    }
    if (q.bookingId) {
      where.push("p.booking_id = ?");
      params.push(q.bookingId);
    }
    const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const page = q.page ?? 1,
      pageSize = q.pageSize ?? 50;
    const [count] = (await this.dataSource.query(`SELECT COUNT(*) AS n FROM payments p ${w}`, params)) as Array<{ n: string }>;
    const rows = (await this.dataSource.query(`${this.paymentSelect} ${w} ORDER BY p.paid_at DESC, p.id DESC LIMIT ? OFFSET ?`, [
      ...params,
      pageSize,
      (page - 1) * pageSize,
    ])) as Array<Record<string, unknown>>;
    // Totaluri pe metodă și valută (fără cele anulate), pentru registrul de casă.
    const sums = (await this.dataSource.query(
      `SELECT p.method,p.currency,
         SUM(CASE WHEN p.kind IN ('payment','deposit_hold') THEN p.amount ELSE -p.amount END) AS net,
         SUM(CASE WHEN p.kind IN ('payment','deposit_hold') THEN p.amount_ron ELSE -p.amount_ron END) AS netRon
       FROM payments p ${w ? w + " AND" : "WHERE"} p.voided_at IS NULL AND p.kind <> 'deposit_retain'
       GROUP BY p.method,p.currency ORDER BY p.method,p.currency`,
      params,
    )) as Array<{ method: string; currency: string; net: string; netRon: string }>;
    const total = Number(count.n);
    return {
      items: rows.map((r) => this.publicPayment(r)),
      total,
      page,
      pageSize,
      pages: Math.max(1, Math.ceil(total / pageSize)),
      sums: sums.map((s) => ({ method: s.method, currency: s.currency, net: major(s.net), netRon: major(s.netRon) })),
    };
  }

  /** Rezervările (neanulate) care mai au de plată, sau garanții nerestituite. */
  async outstanding() {
    const rows = (await this.dataSource.query(
      `SELECT x.*, x.total - x.paid + x.refunded AS balance FROM (
         SELECT b.id AS bookingId,b.status,b.customer,b.currency,b.total,
           DATE_FORMAT(b.start_at,'%Y-%m-%dT%H:%i') AS startAt,DATE_FORMAT(b.end_at,'%Y-%m-%dT%H:%i') AS endAt,
           TRIM(CONCAT(COALESCE(NULLIF(c.name,''),CONCAT(COALESCE(c.make,''),' ',COALESCE(c.model,''))),IF(c.plate IS NULL OR c.plate='','',CONCAT(' · ',c.plate)))) AS label,
           COALESCE(SUM(CASE WHEN p.kind='payment' THEN p.amount_booking END),0) AS paid,
           COALESCE(SUM(CASE WHEN p.kind='refund' THEN p.amount_booking END),0) AS refunded,
           COALESCE(SUM(CASE WHEN p.kind='deposit_hold' THEN p.amount_booking WHEN p.kind IN ('deposit_release','deposit_retain') THEN -p.amount_booking END),0) AS deposit
         FROM bookings b JOIN cars c ON c.id=b.vehicle
         LEFT JOIN payments p ON p.booking_id=b.id AND p.voided_at IS NULL
         WHERE b.status NOT IN ('cancelled','no_show')
         GROUP BY b.id) x
       WHERE x.total - x.paid + x.refunded > 0 OR x.deposit > 0
       ORDER BY x.startAt`,
    )) as Array<Record<string, string>>;
    return rows.map((r) => ({
      bookingId: Number(r.bookingId),
      status: r.status,
      customer: r.customer,
      label: r.label,
      currency: r.currency,
      startAt: r.startAt,
      endAt: r.endAt,
      total: major(r.total),
      paid: major(Number(r.paid) - Number(r.refunded)),
      balance: major(r.balance),
      deposit: major(r.deposit),
      // Restant: resursa a fost deja predată / returnată și nu e achitată integral.
      overdue: Number(r.balance) > 0 && ["active", "returned", "completed"].includes(r.status),
    }));
  }
}
