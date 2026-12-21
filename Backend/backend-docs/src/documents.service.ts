import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { CreateTemplateDto } from "./dto/create-template.dto";
import { GenerateContractDto } from "./dto/generate-contract.dto";
import { ListContractsDto } from "./dto/list-contracts.dto";
import { PreviewContractDto } from "./dto/preview-contract.dto";
import { SaveTemplateContentDto } from "./dto/save-template-content.dto";
import { UpdateTemplateDto } from "./dto/update-template.dto";
import {
  DEFAULT_TEMPLATE_HTML,
  extractVariables,
  extractVariablesFromText,
  fillDocx,
  fillPlaceholders,
  htmlToDocxBuffer,
  KNOWN_VARIABLES,
  VARIABLE_CATALOG,
} from "./docx";
import { DocumentTemplateVersion } from "./entities/document-template-version.entity";
import { DocumentTemplate } from "./entities/document-template.entity";
import { GeneratedContract } from "./entities/generated-contract.entity";
import { deleteStored, readStored, saveBuffer } from "./storage";

const MAX_DOCX = 8 * 1024 * 1024;

const KIND_LABELS: Record<string, string> = { vehicle: "Vehicul", apartment: "Apartament", equipment: "Utilaj" };
const UNIT_LABELS: Record<string, string> = { hour: "oră", day: "zi", night: "noapte", week: "săptămână", month: "lună" };

function isoDay(value: unknown) {
  if (value instanceof Date)
    return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bucharest" }).format(value);
  return String(value ?? "").slice(0, 10);
}

function formatDay(value: unknown) {
  const [y, m, d] = isoDay(value).split("-");
  return y && m && d ? `${d}.${m}.${y}` : "";
}

@Injectable()
export class DocumentsService {
  constructor(
    @InjectRepository(DocumentTemplate)
    private readonly templates: Repository<DocumentTemplate>,
    @InjectRepository(DocumentTemplateVersion)
    private readonly versions: Repository<DocumentTemplateVersion>,
    @InjectRepository(GeneratedContract)
    private readonly contracts: Repository<GeneratedContract>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  private validateUpload(file?: Express.Multer.File) {
    if (!file) throw new BadRequestException("Încarcă un fișier .docx.");
    if (file.size > MAX_DOCX)
      throw new BadRequestException("Fișierul depășește 8 MB.");
    if (!file.originalname.toLowerCase().endsWith(".docx"))
      throw new BadRequestException("Doar fișiere .docx sunt acceptate.");
    if (
      file.mimetype &&
      ![
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/octet-stream",
        "application/zip",
      ].includes(file.mimetype)
    )
      throw new BadRequestException("Tip de fișier neacceptat.");
    try {
      extractVariables(file.buffer);
    } catch {
      throw new BadRequestException("Fișierul nu este un document Word valid.");
    }
    return file;
  }

  async listTemplates() {
    const list = await this.templates.find({ order: { updatedAt: "DESC" } });
    const versions = await this.versions.find();
    return list.map((template) => {
      const active = versions.find((v) => v.id === template.activeVersionId);
      return {
        id: template.id,
        label: template.label,
        activeVersionId: template.activeVersionId,
        createdBy: template.createdBy,
        createdAt: template.createdAt,
        updatedAt: template.updatedAt,
        version: active?.version ?? null,
        originalName: active?.originalName ?? null,
        hasContent: Boolean(active?.contentHtml),
        variables: active?.variables ?? [],
      };
    });
  }

  catalog() {
    return { variables: VARIABLE_CATALOG };
  }

  async getTemplate(id: number) {
    const { template, version } = await this.getActiveVersion(id);
    return {
      id: template.id,
      label: template.label,
      versionId: version.id,
      version: version.version,
      originalName: version.originalName,
      contentHtml: version.contentHtml || DEFAULT_TEMPLATE_HTML,
      variables: version.variables,
      hasDocx: Boolean(version.storageKey),
      createdAt: template.createdAt,
      updatedAt: template.updatedAt,
    };
  }

  async createTemplate(
    dto: CreateTemplateDto,
    file: Express.Multer.File | undefined,
    userId: number,
  ) {
    const label = (
      dto.label?.trim() ||
      file?.originalname.replace(/\.docx$/i, "") ||
      "Template nou"
    ).slice(0, 120);
    if (!label) throw new BadRequestException("Câmp invalid: Denumire template");

    let storageKey: string | null = null;
    let originalName: string | null = null;
    let contentHtml: string | null = DEFAULT_TEMPLATE_HTML;
    let variables: string[] = extractVariablesFromText(DEFAULT_TEMPLATE_HTML);

    if (file) {
      const uploaded = this.validateUpload(file);
      variables = extractVariables(uploaded.buffer);
      storageKey = await saveBuffer("templates", uploaded.buffer);
      originalName = uploaded.originalname.slice(0, 255);
      contentHtml = `<p><em>Template importat din ${originalName}. Editează textul aici sau folosește fișierul Word la generare.</em></p>
<p>${variables.map((v) => `{{${v}}}`).join(" · ") || "Adaugă text și variabile {{client.name}}."}</p>`;
    }

    try {
      return await this.dataSource.transaction(async (manager) => {
        const template = await manager.save(
          manager.create(DocumentTemplate, {
            label,
            createdBy: userId,
            activeVersionId: null,
          }),
        );
        const version = await manager.save(
          manager.create(DocumentTemplateVersion, {
            templateId: template.id,
            version: 1,
            storageKey,
            originalName,
            contentHtml,
            variables,
            createdBy: userId,
          }),
        );
        template.activeVersionId = version.id;
        await manager.save(template);
        return { id: template.id, versionId: version.id, variables };
      });
    } catch (error) {
      if (storageKey) await deleteStored("templates", storageKey);
      throw error;
    }
  }

  async saveContent(
    id: number,
    dto: SaveTemplateContentDto,
    userId: number,
  ) {
    const { template, version } = await this.getActiveVersion(id);
    const contentHtml = dto.contentHtml.trim();
    if (!contentHtml)
      throw new BadRequestException("Documentul nu poate fi gol.");
    const variables = extractVariablesFromText(contentHtml);
    version.contentHtml = contentHtml;
    version.variables = variables;
    version.createdBy = userId;
    await this.versions.save(version);
    template.updatedAt = new Date();
    await this.templates.save(template);
    return { ok: true, versionId: version.id, variables };
  }

  async updateTemplate(
    id: number,
    dto: UpdateTemplateDto,
    file: Express.Multer.File | undefined,
    userId: number,
  ) {
    const template = await this.templates.findOneBy({ id });
    if (!template) throw new NotFoundException("Template inexistent.");
    if (dto.label?.trim()) {
      template.label = dto.label.trim().slice(0, 120);
      await this.templates.save(template);
    }
    if (!file) return { ok: true };
    const uploaded = this.validateUpload(file);
    const variables = extractVariables(uploaded.buffer);
    const latest = await this.versions
      .createQueryBuilder("v")
      .select("MAX(v.version)", "version")
      .where("v.template_id = :id", { id })
      .getRawOne<{ version: string | null }>();
    const nextVersion = Number(latest?.version || 0) + 1;
    const storageKey = await saveBuffer("templates", uploaded.buffer);
    const contentHtml = `<p><em>Versiune Word ${nextVersion}: ${uploaded.originalname}</em></p>
<p>${variables.map((v) => `{{${v}}}`).join(" · ")}</p>`;
    try {
      const version = await this.versions.save(
        this.versions.create({
          templateId: id,
          version: nextVersion,
          storageKey,
          originalName: uploaded.originalname.slice(0, 255),
          contentHtml,
          variables,
          createdBy: userId,
        }),
      );
      template.activeVersionId = version.id;
      await this.templates.save(template);
      return {
        ok: true,
        versionId: version.id,
        version: nextVersion,
        variables,
      };
    } catch (error) {
      await deleteStored("templates", storageKey);
      throw error;
    }
  }

  async deleteTemplate(id: number) {
    const used = await this.contracts.findOne({
      where: { templateId: id },
      select: { id: true },
    });
    if (used)
      throw new BadRequestException(
        "Template-ul are contracte generate. Nu poate fi șters.",
      );
    const versions = await this.versions.find({ where: { templateId: id } });
    await this.templates.delete(id);
    await Promise.all(
      versions
        .filter((v) => v.storageKey)
        .map((v) => deleteStored("templates", v.storageKey!)),
    );
    return { ok: true };
  }

  async getActiveVersion(templateId: number) {
    const template = await this.templates.findOneBy({ id: templateId });
    if (!template?.activeVersionId)
      throw new NotFoundException("Template inexistent.");
    const version = await this.versions.findOneBy({
      id: template.activeVersionId,
    });
    if (!version) throw new NotFoundException("Template inexistent.");
    return { template, version };
  }

  async downloadTemplate(id: number) {
    const { template, version } = await this.getActiveVersion(id);
    if (version.storageKey) {
      const buffer = await readStored("templates", version.storageKey);
      return {
        buffer,
        filename: version.originalName || `${template.label}.docx`,
        label: template.label,
      };
    }
    const html = version.contentHtml || DEFAULT_TEMPLATE_HTML;
    const buffer = await htmlToDocxBuffer(html, template.label);
    return {
      buffer,
      filename: `${template.label.replace(/[^\w.-]+/g, "_").slice(0, 80)}.docx`,
      label: template.label,
    };
  }

  private async resolveContext(input: {
    bookingId?: number | null;
    clientId?: number | null;
    vehicleId?: number | null;
  }) {
    let bookingId = input.bookingId ?? null;
    let clientId = input.clientId ?? null;
    let vehicleId = input.vehicleId ?? null;
    const flat: Record<string, string> = {};
    const set = (key: string, value: unknown) => {
      if (value == null || value === "") return;
      flat[key] = String(value);
    };
    const money = (cents: unknown) =>
      cents == null ? "" : (Number(cents) / 100).toFixed(2);

    set("contract.date", formatDay(new Date()));
    let company: Record<string, unknown> = {};
    try {
      const rows = await this.dataSource.query(
        `SELECT name, cui, registration_number AS registrationNumber, address, representative
         FROM company_settings WHERE id=1 LIMIT 1`,
      );
      company = rows[0] || {};
    } catch {
      /* serviciul de date firmă nu a pornit încă; rămân valorile din mediu */
    }
    set("company.name", company.name ?? process.env.COMPANY_NAME);
    set("company.cui", company.cui ?? process.env.COMPANY_CUI);
    set("company.address", company.address ?? process.env.COMPANY_ADDRESS);
    set(
      "company.registrationNumber",
      company.registrationNumber ?? process.env.COMPANY_REG_NUMBER,
    );
    set(
      "company.representative",
      company.representative ?? process.env.COMPANY_REPRESENTATIVE,
    );
    set("contract.deposit", process.env.CONTRACT_DEPOSIT);

    if (bookingId) {
      const rows = await this.dataSource.query(
        `SELECT b.id,b.vehicle,b.customer,b.start,b.finish,b.total,b.status,b.currency,b.units,b.rate_unit AS rateUnit,b.rent_total AS rentTotal,b.extras_total AS extrasTotal,
          b.discount_total AS discountTotal,b.vat_total AS vatTotal,
          (SELECT GROUP_CONCAT(CONCAT(e.name,' ×',e.qty) SEPARATOR ', ') FROM booking_extras e WHERE e.booking_id=b.id) AS extrasList,
          TIME_FORMAT(b.pickup_time,'%H:%i') AS pickupTime,
          TIME_FORMAT(b.return_time,'%H:%i') AS returnTime,
          r.client_id AS clientId,
          h.pickup_km AS pickupKm,h.pickup_fuel AS pickupFuel,h.pickup_notes AS pickupNotes,
          h.return_km AS returnKm,h.fuel_percent AS returnFuel,h.damage_notes AS damageNotes
         FROM bookings b
         LEFT JOIN booking_records r ON r.booking_id=b.id
         LEFT JOIN booking_handovers h ON h.booking_id=b.id
         WHERE b.id=? LIMIT 1`,
        [bookingId],
      );
      const booking = rows[0];
      if (!booking) throw new NotFoundException("Rezervare inexistentă.");
      vehicleId = vehicleId || booking.vehicle;
      clientId = clientId || booking.clientId;
      const days = Math.max(
        1,
        Math.round(
          (Date.parse(isoDay(booking.finish)) - Date.parse(isoDay(booking.start))) /
            86400000,
        ),
      );
      set("contract.number", String(booking.id).padStart(5, "0"));
      set("reservation.startDate", formatDay(booking.start));
      set("reservation.endDate", formatDay(booking.finish));
      set("reservation.startTime", booking.pickupTime);
      set("reservation.endTime", booking.returnTime);
      set("reservation.days", days);
      set("reservation.price", money(booking.total));
      set("reservation.units", booking.units);
      set("reservation.unit", UNIT_LABELS[booking.rateUnit as string] ?? booking.rateUnit);
      set("reservation.currency", booking.currency);
      set("reservation.rentPrice", booking.rentTotal != null ? money(booking.rentTotal) : null);
      set("reservation.extras", booking.extrasList);
      set("reservation.extrasPrice", Number(booking.extrasTotal) ? money(booking.extrasTotal) : null);
      set("reservation.discount", Number(booking.discountTotal) ? money(booking.discountTotal) : null);
      set("reservation.vat", Number(booking.vatTotal) ? money(booking.vatTotal) : null);
      set("contract.price", money(booking.total));
      set("contract.totalPrice", money(booking.total));
      set("contract.dailyRate", (Number(booking.total) / 100 / days).toFixed(2));
      set("client.name", booking.customer);
      set("handover.mileage", booking.pickupKm);
      set("handover.fuelLevel", booking.pickupFuel != null ? `${booking.pickupFuel}%` : null);
      set("handover.notes", booking.pickupNotes);
      set("handover.returnMileage", booking.returnKm);
      set("handover.returnFuelLevel", booking.returnFuel != null ? `${booking.returnFuel}%` : null);
      set("handover.condition", booking.damageNotes);
      set("vehicle.startMileage", booking.pickupKm);
    }

    if (vehicleId) {
      const cars = await this.dataSource.query(
        `SELECT c.kind,c.name,c.attributes,c.make,c.model,c.plate,c.rate,p.vin,p.year,p.fuel,p.color,p.mileage,
          p.transmission,p.seats
         FROM cars c LEFT JOIN car_profiles p ON p.vehicle=c.id
         WHERE c.id=? LIMIT 1`,
        [vehicleId],
      );
      const car = cars[0];
      if (!car) throw new NotFoundException("Resursă inexistentă.");
      let attrs: Record<string, unknown> = {};
      try {
        attrs = car.attributes ? JSON.parse(car.attributes) : {};
      } catch {}
      set("resource.name", car.name || [car.make, car.model].filter(Boolean).join(" "));
      set("resource.type", KIND_LABELS[car.kind as string] ?? car.kind);
      set("resource.address", attrs.address as string | undefined);
      set("resource.serialNumber", attrs.serialNumber as string | undefined);
      set("vehicle.brand", car.make);
      set("vehicle.model", car.model);
      set("vehicle.plate", car.plate);
      set("vehicle.vin", car.vin);
      set("vehicle.year", car.year);
      set("vehicle.fuelType", car.fuel);
      set("vehicle.color", car.color);
      set("vehicle.transmission", car.transmission);
      set("vehicle.seats", car.seats);
      if (!flat["vehicle.startMileage"]) set("vehicle.startMileage", car.mileage);
      if (!flat["handover.mileage"]) set("handover.mileage", car.mileage);
      if (!flat["contract.dailyRate"]) set("contract.dailyRate", money(car.rate));
    }

    if (clientId) {
      const clients = await this.dataSource.query(
        `SELECT c.name,c.email,c.phone,p.kind,p.surname,p.given_name AS givenName,p.company,
          p.identifier,p.county,p.city,p.street
         FROM rental_clients c
         LEFT JOIN client_profiles p ON p.client_id=c.id
         WHERE c.id=? LIMIT 1`,
        [clientId],
      );
      const client = clients[0];
      if (!client) throw new NotFoundException("Client inexistent.");
      set(
        "client.name",
        client.company ||
          [client.surname, client.givenName].filter(Boolean).join(" ") ||
          client.name,
      );
      set("client.email", client.email);
      set("client.phone", client.phone);
      set("client.identifier", client.identifier);
      if (client.kind === "individual") set("client.cnp", client.identifier);
      if (client.kind === "company") set("client.cui", client.identifier);
      set(
        "client.address",
        [client.street, client.city, client.county].filter(Boolean).join(", "),
      );
      set("client.city", client.city);
      set("client.county", client.county);
    }

    return { bookingId, clientId, vehicleId, flat };
  }

  async preview(dto: PreviewContractDto) {
    const { version } = await this.getActiveVersion(dto.templateId);
    const context = await this.resolveContext(dto);
    const filled: Record<string, string> = {};
    const missing: string[] = [];
    for (const key of version.variables) {
      if (context.flat[key]) filled[key] = context.flat[key];
      else missing.push(key);
    }
    return {
      templateId: dto.templateId,
      versionId: version.id,
      version: version.version,
      variables: version.variables,
      bookingId: context.bookingId,
      clientId: context.clientId,
      vehicleId: context.vehicleId,
      filled,
      missing,
      known: KNOWN_VARIABLES,
      catalog: VARIABLE_CATALOG,
    };
  }

  private async renderOutput(
    version: DocumentTemplateVersion,
    values: Record<string, string>,
    title: string,
  ) {
    if (version.contentHtml) {
      const filled = fillPlaceholders(version.contentHtml, values);
      return htmlToDocxBuffer(filled, title);
    }
    if (!version.storageKey)
      throw new BadRequestException("Template-ul nu are conținut.");
    const templateBuffer = await readStored("templates", version.storageKey);
    return fillDocx(templateBuffer, values);
  }

  async generate(dto: GenerateContractDto, userId: number) {
    const { template, version } = await this.getActiveVersion(dto.templateId);
    const context = await this.resolveContext(dto);
    if (!context.bookingId && !context.clientId && !context.vehicleId)
      throw new BadRequestException(
        "Selectează cel puțin o rezervare, un client sau un vehicul.",
      );
    const extras: Record<string, string> = {};
    for (const [key, value] of Object.entries(dto.extras || {})) {
      if (
        !KNOWN_VARIABLES.includes(key) &&
        !version.variables.includes(key)
      )
        continue;
      if (typeof value === "string") extras[key] = value.slice(0, 500);
      else if (typeof value === "number") extras[key] = String(value);
    }
    const values = { ...context.flat, ...extras };
    for (const key of version.variables) if (values[key] == null) values[key] = "";
    let output: Buffer;
    try {
      output = await this.renderOutput(version, values, template.label);
    } catch {
      throw new BadRequestException(
        "Completarea template-ului a eșuat. Verifică variabilele din document.",
      );
    }
    const storageKey = await saveBuffer("contracts", output);
    try {
      const label = (
        dto.label?.trim() ||
        `${template.label} · ${values["client.name"] || values["vehicle.plate"] || "contract"}`
      ).slice(0, 180);
      const saved = await this.contracts.save(
        this.contracts.create({
          templateId: template.id,
          templateVersionId: version.id,
          bookingId: context.bookingId,
          clientId: context.clientId,
          vehicleId: context.vehicleId,
          label,
          storageKey,
          extras,
          createdBy: userId,
        }),
      );
      return { id: saved.id, label: saved.label };
    } catch (error) {
      await deleteStored("contracts", storageKey);
      throw error;
    }
  }

  async listContracts(query: ListContractsDto) {
    const qb = this.contracts
      .createQueryBuilder("c")
      .leftJoinAndSelect("c.template", "t")
      .leftJoinAndSelect("c.templateVersion", "v")
      .orderBy("c.createdAt", "DESC")
      .take(200);
    if (query.bookingId)
      qb.andWhere("c.bookingId = :bookingId", { bookingId: query.bookingId });
    if (query.clientId)
      qb.andWhere("c.clientId = :clientId", { clientId: query.clientId });
    const list = await qb.getMany();
    return list.map((row) => ({
      id: row.id,
      templateId: row.templateId,
      templateVersionId: row.templateVersionId,
      bookingId: row.bookingId,
      clientId: row.clientId,
      vehicleId: row.vehicleId,
      label: row.label,
      templateLabel: row.template?.label,
      version: row.templateVersion?.version,
      extras: row.extras,
      createdBy: row.createdBy,
      createdAt: row.createdAt,
    }));
  }

  async downloadContract(id: number) {
    const contract = await this.contracts.findOneBy({ id });
    if (!contract) throw new NotFoundException("Contract inexistent.");
    const buffer = await readStored("contracts", contract.storageKey);
    const filename = `${contract.label.replace(/[^\w.-]+/g, "_").slice(0, 80)}.docx`;
    return { buffer, filename };
  }

  async deleteContract(id: number) {
    const contract = await this.contracts.findOneBy({ id });
    if (!contract) throw new NotFoundException("Contract inexistent.");
    await this.contracts.delete(id);
    await deleteStored("contracts", contract.storageKey);
    return { ok: true };
  }
}
