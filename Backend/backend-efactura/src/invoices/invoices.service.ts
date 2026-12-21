import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import { Brackets, DataSource, In, Repository } from "typeorm";
import * as api from "../anaf/anaf-api";
import { AnafError } from "../anaf/anaf-oauth";
import type { Actor } from "../common/actor";
import type { AnafEnvironment } from "../connection/connection.entity";
import { ConnectionService } from "../connection/connection.service";
import { EfacturaInvoice, type InvoiceDirection } from "./invoice.entity";
import type { ListInvoicesQueryDto, TestInvoiceDto } from "./invoices.dto";
import { buildTestInvoice } from "./test-invoice";
import { invoiceXmlFromZip, parseInvoiceXml } from "./ubl";
import { readZip } from "./zip";

const DOWNLOAD_CONCURRENCY = 4;
const MAX_REPORTED_ERRORS = 20;
/** Preluare automată: la 6 ore, ultimele 3 zile (dezactivabilă cu EFACTURA_AUTO_SYNC=false). */
const AUTO_SYNC_MS = 6 * 3_600_000;
const AUTO_SYNC_DAYS = 3;

function direction(type: string): InvoiceDirection | null {
  const t = type.toUpperCase();
  if (t.includes("FACTURA PRIMITA")) return "received";
  if (t.includes("FACTURA TRIMISA")) return "sent";
  return null;
}

const isoDate = (value: string | null) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null);
const clip = (value: string | null, max: number) => (value ? value.slice(0, max) : null);

@Injectable()
export class InvoicesService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(InvoicesService.name);
  private syncing = false;
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @InjectRepository(EfacturaInvoice) private readonly invoices: Repository<EfacturaInvoice>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly connection: ConnectionService,
  ) {}

  onModuleInit() {
    if (process.env.EFACTURA_AUTO_SYNC === "false") return;
    this.timer = setInterval(() => void this.autoSync(), AUTO_SYNC_MS);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  /** Rulează doar dacă firma folosește eFactura și aplicația e conectată; erorile doar se jurnalizează. */
  private async autoSync() {
    try {
      const rows = (await this.dataSource
        .query("SELECT efactura_enabled AS enabled FROM company_settings WHERE id = 1")
        .catch(() => [])) as Array<{ enabled: number | boolean }>;
      if (rows[0] && !Number(rows[0].enabled)) return;
      const settings = await this.connection.getSettings();
      if (!settings.connected || !settings.effectiveCif) return;
      const r = await this.sync(AUTO_SYNC_DAYS, null);
      if (r.imported || r.failed) this.logger.log(`Preluare automată: ${r.imported} facturi noi, ${r.failed} erori.`);
    } catch (e) {
      this.logger.warn(`Preluarea automată a eșuat: ${e instanceof Error ? e.message : e}`);
    }
  }

  private async audit(by: Actor | null, details: object) {
    try {
      await this.dataSource.query(
        `INSERT INTO audit_log(actor_id, actor_email, action, entity_type, entity_id, details, created_at)
         VALUES (?, ?, 'efactura.sync', 'efactura', '1', ?, UTC_TIMESTAMP(3))`,
        [by?.id ?? null, by?.email ?? "preluare automată", JSON.stringify(details)],
      );
    } catch {
      /* fără audit_log nu blocăm preluarea */
    }
  }

  /** Mesajele din SPV; la 401 reîncearcă o dată cu un token reînnoit. */
  private async messages(environment: AnafEnvironment, cif: string, days: number) {
    let token = await this.connection.accessToken();
    try {
      return { token, messages: await api.listMessages(environment, token, cif, days) };
    } catch (e) {
      if (!(e instanceof AnafError) || e.status !== 401) throw this.connection.httpError(e);
    }
    token = await this.connection.accessToken(true);
    try {
      return { token, messages: await api.listMessages(environment, token, cif, days) };
    } catch (e) {
      throw this.connection.httpError(e);
    }
  }

  /** Descarcă din SPV facturile primite și trimise din ultimele `days` zile, în mediul selectat. */
  async sync(days: number, by: Actor | null) {
    if (this.syncing) throw new ConflictException("O preluare este deja în curs. Încearcă peste un minut.");
    this.syncing = true;
    try {
      const { environment, cif } = await this.connection.syncTarget();
      if (!cif) throw new BadRequestException("Completează CUI-ul firmei în Companie (sau CIF-ul interogat la conexiunea ANAF).");
      const { token, messages } = await this.messages(environment, cif, days);
      const invoiceMessages = messages.filter((m) => m.id && direction(m.type));
      const known = new Set(
        invoiceMessages.length
          ? (
              await this.invoices.find({
                select: { anafMessageId: true },
                where: { environment, anafMessageId: In(invoiceMessages.map((m) => m.id)) },
              })
            ).map((i) => i.anafMessageId)
          : [],
      );
      const queue = invoiceMessages.filter((m) => !known.has(m.id));
      const errors: string[] = [];
      let imported = 0;
      const worker = async () => {
        for (let m = queue.shift(); m; m = queue.shift()) {
          try {
            await this.importMessage(environment, token, m);
            imported++;
          } catch (e) {
            errors.push(e instanceof Error ? e.message : String(e));
          }
        }
      };
      await Promise.all(Array.from({ length: DOWNLOAD_CONCURRENCY }, worker));
      const rejected = await this.rejectedUploads(environment, token, messages);
      await this.connection.markSynced();
      const result = {
        // Câte mesaje de fiecare tip a întors SPV-ul (ex. „FACTURA TRIMISA: 2”), ca să se vadă ce a găsit ANAF.
        types: Object.entries(
          messages.reduce<Record<string, number>>((acc, m) => ((acc[m.type || "necunoscut"] = (acc[m.type || "necunoscut"] ?? 0) + 1), acc), {}),
        ).map(([type, count]) => ({ type, count })),
        rejected,
        environment,
        days,
        messages: messages.length,
        invoiceMessages: invoiceMessages.length,
        imported,
        alreadyImported: known.size,
        failed: errors.length,
        errors: errors.slice(0, MAX_REPORTED_ERRORS),
      };
      await this.audit(by, { ...result, errors: undefined });
      return result;
    } finally {
      this.syncing = false;
    }
  }

  /**
   * Încărcările respinse de ANAF („ERORI FACTURA”): nu sunt facturi, dar fără ele o factură trimisă
   * pare să fi dispărut. Descărcăm arhiva de erori și scoatem textul (cele mai recente 10).
   */
  private async rejectedUploads(environment: AnafEnvironment, token: string, messages: api.AnafMessage[]) {
    const errorsOf = messages
      .filter((m) => m.id && /ERORI/i.test(m.type))
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
      .slice(0, 10);
    const out: Array<{ id: string; uploadId: string | null; date: Date | null; details: string; errors: string[] }> = [];
    for (const m of errorsOf) {
      let errors: string[] = [];
      try {
        const zip = await api.downloadMessage(environment, token, m.id);
        errors = readZip(zip, 2 * 1024 * 1024)
          .filter((e) => e.name.toLowerCase().endsWith(".xml") && !e.name.toLowerCase().includes("semnatura"))
          .flatMap((e) =>
            [...e.data().toString("utf8").matchAll(/errorMessage="([^"]*)"/g)].map((x) =>
              x[1].replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"),
            ),
          )
          .slice(0, 20);
      } catch (e) {
        errors = [`Detaliile nu au putut fi descărcate: ${e instanceof Error ? e.message : e}`];
      }
      out.push({ id: m.id, uploadId: m.uploadId, date: m.createdAt, details: m.details, errors });
    }
    return out;
  }

  private async importMessage(environment: AnafEnvironment, token: string, m: api.AnafMessage) {
    const xml = invoiceXmlFromZip(await api.downloadMessage(environment, token, m.id));
    let summary;
    try {
      summary = parseInvoiceXml(xml);
    } catch (e) {
      throw new Error(`Mesajul ${m.id}: ${e instanceof Error ? e.message : "XML invalid"}`);
    }
    await this.invoices
      .createQueryBuilder()
      .insert()
      .into(EfacturaInvoice)
      .values({
        environment,
        anafMessageId: m.id,
        anafUploadId: m.uploadId,
        direction: direction(m.type)!,
        messageDate: m.createdAt,
        documentType: summary.documentType,
        number: clip(summary.number, 120),
        issueDate: isoDate(summary.issueDate),
        dueDate: isoDate(summary.dueDate),
        supplierName: clip(summary.supplierName, 254),
        supplierCif: clip(summary.supplierCif, 32),
        customerName: clip(summary.customerName, 254),
        customerCif: clip(summary.customerCif, 32),
        currency: clip(summary.currency, 3),
        totalWithoutVat: summary.totalWithoutVat,
        vatAmount: summary.vatAmount,
        totalAmount: summary.totalAmount,
        xml,
      })
      .orIgnore()
      // La un duplicat (preluări simultane) MySQL nu întoarce ID; nu cerem TypeORM să-l citească.
      .updateEntity(false)
      .execute();
  }

  async list(query: ListInvoicesQueryDto) {
    const { environment } = await this.connection.syncTarget();
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 20;
    const qb = this.invoices.createQueryBuilder("i").where("i.environment = :environment", { environment });
    if (query.direction) qb.andWhere("i.direction = :direction", { direction: query.direction });
    const q = query.q?.trim();
    if (q)
      qb.andWhere(
        new Brackets((w) =>
          ["number", "supplierName", "supplierCif", "customerName", "customerCif"].forEach((f) =>
            w.orWhere(`i.${f} LIKE :q`, { q: `%${q.replace(/[\\%_]/g, "\\$&")}%` }),
          ),
        ),
      );
    const [items, total] = await qb
      .orderBy("i.issueDate", "DESC")
      .addOrderBy("i.id", "DESC")
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return { items, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)), environment };
  }

  private async withXml(id: number) {
    const invoice = await this.invoices.createQueryBuilder("i").addSelect("i.xml").where("i.id = :id", { id }).getOne();
    if (!invoice) throw new NotFoundException("Factura nu există.");
    return invoice;
  }

  private fileName(invoice: EfacturaInvoice, ext: string) {
    const base = (invoice.number || `factura-${invoice.anafMessageId}`).replace(/[^\w.-]+/g, "_");
    return `${base}.${ext}`;
  }

  async xml(id: number) {
    const invoice = await this.withXml(id);
    return { body: Buffer.from(invoice.xml, "utf8"), fileName: this.fileName(invoice, "xml") };
  }

  async pdf(id: number) {
    const invoice = await this.withXml(id);
    try {
      return { body: await api.xmlToPdf(invoice.xml, invoice.documentType), fileName: this.fileName(invoice, "pdf") };
    } catch (e) {
      throw this.connection.httpError(e);
    }
  }

  // ——— Factură de test (doar mediul de test ANAF) ———

  private bucharestDate(offsetDays = 0) {
    return new Date(Date.now() + offsetDays * 86_400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Bucharest" });
  }

  /**
   * Generează o factură CIUS-RO cu firma ca vânzător și cumpărător, o validează la ANAF și o încarcă
   * în SPV-ul de TEST. Refuzată în producție: acolo o factură încărcată are efect fiscal.
   */
  async sendTestInvoice(dto: TestInvoiceDto, by: Actor) {
    const { environment, cif } = await this.connection.syncTarget();
    if (environment !== "test")
      throw new BadRequestException("Facturile de test se pot trimite doar în mediul de test ANAF. Schimbă mediul din Companie.");
    if (!cif) throw new BadRequestException("Completează CUI-ul firmei în Companie.");
    const city = dto.city.trim().toUpperCase().replace(/\s+/g, "");
    if (dto.county === "RO-B" && !/^SECTOR[1-6]$/.test(city))
      throw new BadRequestException("Pentru București, localitatea trebuie să fie sectorul (SECTOR1 … SECTOR6).");
    const rows = (await this.dataSource
      .query("SELECT name, registration_number AS reg FROM company_settings WHERE id = 1")
      .catch(() => [])) as Array<{ name: string | null; reg: string | null }>;
    const name = rows[0]?.name?.trim();
    if (!name) throw new BadRequestException("Completează denumirea firmei în Companie.");
    const number = `TEST-${Date.now().toString(36).toUpperCase()}`;
    const invoice = buildTestInvoice({
      number,
      issueDate: this.bucharestDate(),
      dueDate: this.bucharestDate(30),
      name,
      cif,
      registrationNumber: rows[0]?.reg?.trim() || null,
      county: dto.county,
      city: dto.county === "RO-B" ? city : dto.city.trim(),
      street: dto.street.trim(),
      vatPayer: dto.vatPayer,
      vatRate: 21,
      description: dto.description?.trim() || "Servicii de închiriere (test)",
      quantity: 1,
      price: dto.price,
    });
    let index: string;
    try {
      const check = await api.validateInvoiceXml(invoice.xml);
      if (!check.ok)
        throw new BadRequestException(
          `ANAF a găsit erori în factură: ${check.messages.map((m) => m.replace(/^.*textEroare=/, "")).join("; ")}`,
        );
      index = await api.uploadInvoice(environment, await this.connection.accessToken(), cif, invoice.xml);
    } catch (e) {
      throw this.connection.httpError(e);
    }
    await this.audit(by, { testInvoice: number, uploadIndex: index });
    return { number, uploadIndex: index, net: invoice.net, vat: invoice.vat, total: invoice.total };
  }

  /** Starea unei încărcări în SPV (după câteva secunde–minute devine „ok” sau „nok”). */
  async uploadStatus(index: string) {
    const { environment } = await this.connection.syncTarget();
    try {
      return await api.uploadStatus(environment, await this.connection.accessToken(), index);
    } catch (e) {
      throw this.connection.httpError(e);
    }
  }
}
