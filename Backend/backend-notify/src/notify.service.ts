import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import nodemailer, { type Transporter } from "nodemailer";
import { DataSource } from "typeorm";
import { DEFAULT_TEMPLATES, render } from "./templates";

const SCAN_MS = 5 * 60_000;
const SEND_MS = 60_000;
const MAX_ATTEMPTS = 5;

const fmtLocal = (d: Date) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Bucharest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(d);
const nowLocal = () => fmtLocal(new Date());
const plusHours = (h: number) => fmtLocal(new Date(Date.now() + h * 3600_000));
const money = (minor: number | string, currency: string) =>
  new Intl.NumberFormat("ro-RO", { style: "currency", currency: currency || "RON" }).format(Number(minor) / 100);
const when = (local: string) => local.slice(0, 16).replace("T", " ");

const RESOURCE_LABEL = `TRIM(CONCAT(COALESCE(NULLIF(c.name,''),CONCAT(COALESCE(c.make,''),' ',COALESCE(c.model,''))),IF(c.plate IS NULL OR c.plate='','',CONCAT(' · ',c.plate))))`;

export type Settings = {
  enabled: boolean;
  adminEmail: string | null;
  reminderHours: number;
  docsWarningDays: number;
  replyTo: string | null;
};

/**
 * Notificări email. Nu depinde de celelalte servicii: scanează periodic baza comună (rezervări, plăți,
 * documente), pune emailurile într-o coadă cu cheie unică (fără dubluri) și le trimite prin SMTP.
 */
@Injectable()
export class NotifyService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger("Notify");
  private timers: NodeJS.Timeout[] = [];
  private transporter: Transporter | null = null;
  private running = false;

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async onModuleInit() {
    await this.dataSource.query(`INSERT IGNORE INTO notify_settings(id) VALUES(1)`);
    for (const [code, t] of Object.entries(DEFAULT_TEMPLATES))
      await this.dataSource.query(`INSERT IGNORE INTO notify_templates(code,subject,body,enabled) VALUES(?,?,?,1)`, [code, t.subject, t.body]);
    if (process.env.SMTP_HOST) {
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 465),
        secure: process.env.SMTP_SECURE !== "false",
        auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD || "" } : undefined,
      });
    } else this.log.log("SMTP_HOST lipsește: emailurile se scriu doar în jurnal (stare „logged”).");
    const tick = () => void this.cycle().catch((e) => this.log.warn(`Ciclu notificări eșuat: ${(e as Error).message}`));
    this.timers.push(setInterval(tick, SEND_MS));
    for (const t of this.timers) t.unref();
    setTimeout(tick, 5000).unref();
  }

  onModuleDestroy() {
    for (const t of this.timers) clearInterval(t);
  }

  private lastScan = 0;
  /** La fiecare minut trimite coada; la 5 minute caută și evenimente noi. */
  private async cycle() {
    if (this.running) return;
    this.running = true;
    try {
      if (Date.now() - this.lastScan >= SCAN_MS) {
        this.lastScan = Date.now();
        await this.scan();
      }
      await this.sendPending();
    } finally {
      this.running = false;
    }
  }

  // ─────────────── Setări și șabloane ───────────────

  async settings(): Promise<Settings & { smtp: { configured: boolean; host: string | null; user: string | null; from: string | null } }> {
    const [s] = (await this.dataSource.query(
      `SELECT enabled,admin_email AS adminEmail,reminder_hours AS reminderHours,docs_warning_days AS docsWarningDays,reply_to AS replyTo
       FROM notify_settings WHERE id=1`,
    )) as Array<Settings>;
    return {
      enabled: Boolean(s?.enabled),
      adminEmail: s?.adminEmail ?? null,
      reminderHours: Number(s?.reminderHours ?? 24),
      docsWarningDays: Number(s?.docsWarningDays ?? 21),
      replyTo: s?.replyTo ?? null,
      smtp: {
        configured: Boolean(this.transporter),
        host: process.env.SMTP_HOST || null,
        user: process.env.SMTP_USER || null,
        from: process.env.SMTP_FROM || process.env.SMTP_USER || null,
      },
    };
  }

  async saveSettings(dto: Partial<Settings>) {
    const current = await this.settings();
    const next = { ...current, ...dto };
    await this.dataSource.query(
      `UPDATE notify_settings SET enabled=?,admin_email=?,reminder_hours=?,docs_warning_days=?,reply_to=? WHERE id=1`,
      [next.enabled ? 1 : 0, next.adminEmail || null, next.reminderHours, next.docsWarningDays, next.replyTo || null],
    );
    return this.settings();
  }

  async templates() {
    const rows = (await this.dataSource.query(`SELECT code,subject,body,enabled FROM notify_templates ORDER BY code`)) as Array<
      Record<string, unknown>
    >;
    return rows.map((r) => ({ ...r, enabled: Boolean(r.enabled), vars: DEFAULT_TEMPLATES[r.code as string]?.vars ?? [] }));
  }

  async saveTemplate(code: string, dto: { subject?: string; body?: string; enabled?: boolean }) {
    const rows = (await this.dataSource.query(`SELECT code FROM notify_templates WHERE code=?`, [code])) as unknown[];
    if (!rows.length) throw new NotFoundException("Șablon inexistent.");
    if (dto.subject !== undefined)
      await this.dataSource.query(`UPDATE notify_templates SET subject=? WHERE code=?`, [dto.subject.trim(), code]);
    if (dto.body !== undefined) await this.dataSource.query(`UPDATE notify_templates SET body=? WHERE code=?`, [dto.body, code]);
    if (dto.enabled !== undefined)
      await this.dataSource.query(`UPDATE notify_templates SET enabled=? WHERE code=?`, [dto.enabled ? 1 : 0, code]);
    return { ok: true };
  }

  // ─────────────── Coada ───────────────

  private async company() {
    const rows = (await this.dataSource.query(`SELECT name,address FROM company_settings LIMIT 1`).catch(() => [])) as Array<{
      name: string | null;
      address: string | null;
    }>;
    return { "company.name": rows[0]?.name ?? "", "company.address": rows[0]?.address ?? "", "company.phone": process.env.COMPANY_PHONE ?? "" };
  }

  /** Pune un email în coadă o singură dată pe cheie. Întoarce true dacă e nou. */
  private async enqueue(key: string, event: string, to: string, vars: Record<string, unknown>, bookingId: number | null = null) {
    const [tpl] = (await this.dataSource.query(`SELECT subject,body,enabled FROM notify_templates WHERE code=?`, [event])) as Array<{
      subject: string;
      body: string;
      enabled: number;
    }>;
    if (!tpl || !tpl.enabled) return false;
    const all = { ...(await this.company()), ...vars };
    const res = (await this.dataSource.query(
      `INSERT IGNORE INTO notify_outbox(dedupe_key,event,to_email,subject,body,booking_id,status,send_after) VALUES(?,?,?,?,?,?,'pending',?)`,
      [key.slice(0, 120), event, to, render(tpl.subject, all).slice(0, 250), render(tpl.body, all), bookingId, nowLocal()],
    )) as { affectedRows: number };
    return res.affectedRows > 0;
  }

  /** Caută evenimente noi. Rulează doar dacă notificările sunt activate. */
  async scan() {
    const s = await this.settings();
    if (!s.enabled) return { queued: 0 };
    let queued = 0;
    const now = nowLocal();
    const soon = plusHours(s.reminderHours);
    const bookingSelect = `SELECT b.id,b.status,b.total,b.currency,DATE_FORMAT(b.start_at,'%Y-%m-%d %H:%i') AS startAt,
        DATE_FORMAT(b.end_at,'%Y-%m-%d %H:%i') AS endAt,rc.name AS clientName,rc.email,${RESOURCE_LABEL} AS resource,
        l.name AS locationName,l.address AS locationAddress
      FROM bookings b JOIN cars c ON c.id=b.vehicle JOIN booking_records r ON r.booking_id=b.id
      JOIN rental_clients rc ON rc.id=r.client_id LEFT JOIN locations l ON l.id=c.location_id
      WHERE rc.email IS NOT NULL AND rc.email<>''`;
    type Row = {
      id: number;
      status: string;
      total: string;
      currency: string;
      startAt: string;
      endAt: string;
      clientName: string;
      email: string;
      resource: string;
      locationName: string | null;
      locationAddress: string | null;
    };
    const vars = (b: Row) => ({
      "booking.id": b.id,
      "client.name": b.clientName,
      "resource.name": b.resource,
      "booking.start": when(b.startAt),
      "booking.end": when(b.endAt),
      "booking.total": money(b.total, b.currency),
      "location.name": b.locationName ?? "",
      "location.address": b.locationAddress ?? "",
    });

    // 1. Confirmare: rezervări create în ultimele 48 de ore.
    for (const b of (await this.dataSource.query(
      `${bookingSelect} AND b.status IN ('confirmed','active') AND r.created_utc >= UTC_TIMESTAMP() - INTERVAL 48 HOUR`,
    )) as Row[])
      if (await this.enqueue(`booking.confirmed:${b.id}`, "booking.confirmed", b.email, vars(b), b.id)) queued++;

    // 2. Reamintire preluare: confirmate care încep în următoarele N ore (cheia include ora, deci o mutare retrimite).
    for (const b of (await this.dataSource.query(`${bookingSelect} AND b.status='confirmed' AND b.start_at > ? AND b.start_at <= ?`, [
      now,
      soon,
    ])) as Row[])
      if (await this.enqueue(`booking.pickup:${b.id}:${b.startAt}`, "booking.pickup_reminder", b.email, vars(b), b.id)) queued++;

    // 3. Reamintire returnare: active care se termină în următoarele N ore.
    for (const b of (await this.dataSource.query(`${bookingSelect} AND b.status='active' AND b.end_at > ? AND b.end_at <= ?`, [
      now,
      soon,
    ])) as Row[])
      if (await this.enqueue(`booking.return:${b.id}:${b.endAt}`, "booking.return_reminder", b.email, vars(b), b.id)) queued++;

    // 4. Confirmare de plată (tabela payments există doar dacă rulează backend-finance).
    const payments = (await this.dataSource
      .query(
        `SELECT p.id,p.amount,p.currency,p.booking_id AS bookingId,rc.name AS clientName,rc.email,${RESOURCE_LABEL} AS resource,
           b.total,b.currency AS bookingCurrency,
           (SELECT COALESCE(SUM(CASE WHEN x.kind='payment' THEN x.amount_booking WHEN x.kind='refund' THEN -x.amount_booking END),0)
              FROM payments x WHERE x.booking_id=b.id AND x.voided_at IS NULL) AS paid
         FROM payments p JOIN bookings b ON b.id=p.booking_id JOIN cars c ON c.id=b.vehicle
         JOIN booking_records r ON r.booking_id=b.id JOIN rental_clients rc ON rc.id=r.client_id
         WHERE p.kind='payment' AND p.voided_at IS NULL AND p.created_at >= NOW() - INTERVAL 48 HOUR
           AND rc.email IS NOT NULL AND rc.email<>''`,
      )
      .catch(() => [])) as Array<Record<string, string | number>>;
    for (const p of payments)
      if (
        await this.enqueue(
          `payment:${p.id}`,
          "payment.received",
          String(p.email),
          {
            "booking.id": p.bookingId,
            "client.name": p.clientName,
            "resource.name": p.resource,
            "payment.amount": money(p.amount, String(p.currency)),
            "booking.balance": money(Math.max(0, Number(p.total) - Number(p.paid)), String(p.bookingCurrency)),
          },
          Number(p.bookingId),
        )
      )
        queued++;

    // 5. Rezumat zilnic al documentelor care expiră, către adresa internă.
    if (s.adminEmail) {
      const limit = new Date(Date.now() + s.docsWarningDays * 86400_000).toISOString().slice(0, 10);
      const cars = (await this.dataSource.query(`SELECT c.id,c.docs,${RESOURCE_LABEL} AS label FROM cars c WHERE c.active=1`)) as Array<{
        id: number;
        docs: string;
        label: string;
      }>;
      const lines: string[] = [];
      for (const c of cars) {
        let docs: Record<string, string | null> = {};
        try {
          docs = JSON.parse(c.docs || "{}");
        } catch {}
        for (const [k, d] of Object.entries(docs))
          if (d && d <= limit) lines.push(`- ${c.label}: ${k.toUpperCase()} ${d < now.slice(0, 10) ? "a expirat pe" : "expiră pe"} ${d}`);
      }
      if (lines.length && (await this.enqueue(`docs:${now.slice(0, 10)}`, "docs.expiring", s.adminEmail, { days: s.docsWarningDays, list: lines.sort().join("\n") })))
        queued++;
    }
    return { queued };
  }

  private async sendOne(m: { id: number; toEmail: string; subject: string; body: string; attempts: number }) {
    if (!this.transporter) {
      this.log.log(`[email] către ${m.toEmail}: ${m.subject}`);
      await this.dataSource.query(`UPDATE notify_outbox SET status='logged',sent_at=? WHERE id=?`, [nowLocal(), m.id]);
      return;
    }
    const s = await this.settings();
    try {
      await this.transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: m.toEmail,
        replyTo: s.replyTo || undefined,
        subject: m.subject,
        text: m.body,
      });
      await this.dataSource.query(`UPDATE notify_outbox SET status='sent',sent_at=?,attempts=attempts+1,last_error=NULL WHERE id=?`, [
        nowLocal(),
        m.id,
      ]);
    } catch (e) {
      const attempts = m.attempts + 1;
      // Reîncercări cu pauză crescătoare: 5, 10, 20, 40 de minute.
      await this.dataSource.query(`UPDATE notify_outbox SET status=?,attempts=?,last_error=?,send_after=? WHERE id=?`, [
        attempts >= MAX_ATTEMPTS ? "failed" : "pending",
        attempts,
        String((e as Error).message).slice(0, 500),
        plusHours((5 * 2 ** (attempts - 1)) / 60),
        m.id,
      ]);
    }
  }

  async sendPending() {
    const rows = (await this.dataSource.query(
      `SELECT id,to_email AS toEmail,subject,body,attempts FROM notify_outbox WHERE status='pending' AND send_after<=? ORDER BY id LIMIT 20`,
      [nowLocal()],
    )) as Array<{ id: number; toEmail: string; subject: string; body: string; attempts: number }>;
    for (const m of rows) await this.sendOne(m);
    return { processed: rows.length };
  }

  async test(to: string) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new BadRequestException("Adresă de email invalidă.");
    if (!this.transporter) return { ok: false, message: "SMTP nu este configurat (SMTP_HOST în backend-notify/.env)." };
    try {
      await this.transporter.verify();
      await this.transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to,
        subject: "Test Rent Desk",
        text: "Configurarea SMTP funcționează.",
      });
      return { ok: true, message: `Emailul de test a fost trimis la ${to}.` };
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  }

  async outbox(status?: string, page = 1) {
    const pageSize = 50;
    const where = status ? "WHERE status=?" : "";
    const params = status ? [status] : [];
    const [c] = (await this.dataSource.query(`SELECT COUNT(*) AS n FROM notify_outbox ${where}`, params)) as Array<{ n: string }>;
    const items = await this.dataSource.query(
      `SELECT id,event,to_email AS toEmail,subject,status,attempts,last_error AS lastError,booking_id AS bookingId,
         DATE_FORMAT(created_at,'%Y-%m-%dT%H:%i') AS createdAt,DATE_FORMAT(sent_at,'%Y-%m-%dT%H:%i') AS sentAt
       FROM notify_outbox ${where} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, (page - 1) * pageSize],
    );
    return { items, total: Number(c.n), page, pages: Math.max(1, Math.ceil(Number(c.n) / pageSize)) };
  }

  async retry(id: number) {
    const res = (await this.dataSource.query(
      `UPDATE notify_outbox SET status='pending',attempts=0,last_error=NULL,send_after=? WHERE id=? AND status IN ('failed','logged')`,
      [nowLocal(), id],
    )) as { affectedRows: number };
    if (!res.affectedRows) throw new NotFoundException("Mesajul nu există sau nu poate fi retrimis.");
    return { ok: true };
  }
}
