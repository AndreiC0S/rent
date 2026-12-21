import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from "@nestjs/common";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import { DataSource, QueryFailedError, Repository } from "typeorm";
import { CompanyLookupService } from "./company-lookup";
import { AddBankDto } from "./dto/add-bank.dto";
import { CreateClientDto } from "./dto/create-client.dto";
import { ListClientsQueryDto } from "./dto/list-clients-query.dto";
import { UpdateClientDto } from "./dto/update-client.dto";
import { field, type Actor } from "./domain";
import { AnafRateLimit } from "./entities/anaf-rate-limit.entity";
import { ClientBankAccount } from "./entities/client-bank-account.entity";
import { ClientProfile } from "./entities/client-profile.entity";
import { RentalClient } from "./entities/rental-client.entity";

type ClientBody = CreateClientDto | UpdateClientDto;

type ParsedProfile = {
  name: string;
  values: [
    ClientProfile["kind"],
    string | null,
    string | null,
    string | null,
    string | null,
    string | null,
    string | null,
    string | null,
  ];
};

function optional(value: unknown, label: string, max: number) {
  return value == null || value === "" ? null : field(value, label, max);
}

function duplicate(error: unknown, message: string): never {
  if (
    error instanceof QueryFailedError &&
    typeof error.driverError === "object" &&
    error.driverError !== null &&
    "code" in error.driverError &&
    error.driverError.code === "ER_DUP_ENTRY"
  )
    throw new ConflictException(message);
  throw error;
}

function parseProfile(body: ClientBody): ParsedProfile {
  const { kind } = body;
  if (kind !== "individual" && kind !== "company")
    throw new BadRequestException("Tip de client invalid.");
  const surname =
    kind === "individual" ? field(body.surname, "Nume", 120) : null;
  const givenName =
    kind === "individual" ? field(body.givenName, "Prenume", 120) : null;
  const company =
    kind === "company" ? field(body.company, "Denumire firmă", 254) : null;
  let identifier = optional(
    body.identifier,
    kind === "individual" ? "CNP" : "CUI",
    16,
  );
  if (identifier && kind === "individual" && !/^\d{13}$/.test(identifier))
    throw new BadRequestException("CNP-ul trebuie să aibă 13 cifre.");
  if (identifier && kind === "company") {
    identifier = identifier.toUpperCase().replace(/^RO/, "");
    if (!/^\d{2,10}$/.test(identifier))
      throw new BadRequestException("CUI invalid.");
  }
  return {
    name: company ?? `${surname} ${givenName}`,
    values: [
      kind,
      surname,
      givenName,
      company,
      identifier,
      optional(body.city, "Oraș", 120),
      optional(body.county, "Județ", 120),
      optional(body.street, "Stradă și număr", 254),
    ],
  };
}

function parseIban(value: unknown) {
  const iban = field(value, "IBAN", 64)
    .replace(/\s+/g, "")
    .toUpperCase();
  if (
    !/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban) ||
    (iban.startsWith("RO") && iban.length !== 24)
  )
    throw new BadRequestException("Format IBAN invalid.");
  let remainder = 0;
  for (const c of iban.slice(4) + iban.slice(0, 4)) {
    const digits = c >= "A" ? String(c.charCodeAt(0) - 55) : c;
    for (const digit of digits)
      remainder = (remainder * 10 + Number(digit)) % 97;
  }
  if (remainder !== 1)
    throw new BadRequestException("Cifrele de control ale IBAN-ului sunt incorecte.");
  return iban;
}

function paging(page?: number, pageSize?: number) {
  const p = Math.max(1, Math.trunc(Number(page) || 1));
  const size = Math.min(100, Math.max(1, Math.trunc(Number(pageSize) || 10)));
  return { page: p, pageSize: size, offset: (p - 1) * size };
}

@Injectable()
export class ClientsService implements OnModuleInit {
  constructor(
    @InjectRepository(RentalClient)
    private readonly clients: Repository<RentalClient>,
    @InjectRepository(ClientProfile)
    private readonly profiles: Repository<ClientProfile>,
    @InjectRepository(ClientBankAccount)
    private readonly banks: Repository<ClientBankAccount>,
    @InjectRepository(AnafRateLimit)
    private readonly anafRateLimit: Repository<AnafRateLimit>,
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly companyLookup: CompanyLookupService,
  ) {}

  /** Jurnalul de audit trăiește în backend-auth; scriem direct în tabela comună, ca în restul proiectului. */
  private async logAudit(
    actorInfo: Actor,
    action: string,
    entityId: number,
    details: Record<string, unknown>,
  ) {
    try {
      await this.dataSource.query(
        `INSERT INTO audit_log(actor_id, actor_email, action, entity_type, entity_id, details, created_at)
         VALUES (?, ?, ?, 'client', ?, ?, UTC_TIMESTAMP(3))`,
        [actorInfo.id, actorInfo.email, action, String(entityId), JSON.stringify(details)],
      );
    } catch {
      /* serviciul de identitate nu a pornit încă / tabela audit_log nu există — nu blocăm operațiunea */
    }
  }

  async onModuleInit() {
    const existing = await this.anafRateLimit.findOne({ where: { id: 1 } });
    if (!existing)
      await this.anafRateLimit.insert({ id: 1, lastRequestAt: null });
  }

  async list(query: ListClientsQueryDto) {
    const { page, pageSize, offset } = paging(query.page, query.pageSize);
    const search = (query.q ?? "").trim().slice(0, 120);
    const qb = this.clients
      .createQueryBuilder("c")
      .leftJoin(ClientProfile, "p", "p.client_id = c.id")
      .select([
        "c.id AS id",
        "c.name AS name",
        "c.email AS email",
        "c.phone AS phone",
        "p.kind AS kind",
      ]);
    const countQb = this.clients
      .createQueryBuilder("c")
      .leftJoin(ClientProfile, "p", "p.client_id = c.id");
    if (search) {
      const like = `%${search}%`;
      const filter =
        "(c.name LIKE :like OR c.email LIKE :like OR c.phone LIKE :like OR p.identifier LIKE :like OR p.company LIKE :like)";
      qb.where(filter, { like });
      countQb.where(filter, { like });
    }
    const countRow = await countQb
      .select("COUNT(*)", "total")
      .getRawOne<{ total: string | number }>();
    const total = Number(countRow?.total ?? 0);
    const items = await qb
      .orderBy("c.name")
      .addOrderBy("c.id")
      .limit(pageSize)
      .offset(offset)
      .getRawMany<{ id: number; name: string; email: string | null; phone: string | null; kind: string | null }>();
    return {
      items,
      total,
      page,
      pageSize,
      pages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  lookupCompany(cui: string) {
    return this.companyLookup.lookup(cui);
  }

  async detail(id: number) {
    const rows = await this.dataSource.query(
      `SELECT c.id,c.name,c.email,c.phone,p.kind,
        p.surname,p.given_name AS givenName,p.company,p.identifier,p.city,p.county,p.street
       FROM rental_clients c LEFT JOIN client_profiles p ON p.client_id=c.id WHERE c.id=?`,
      [id],
    );
    const client = rows[0] as Record<string, unknown> | undefined;
    if (!client) throw new NotFoundException("Client inexistent.");
    const bankRows = await this.banks.find({
      where: { clientId: id },
      order: { id: "ASC" },
      select: ["id", "bank", "iban", "currency"],
    });
    return { ...client, banks: bankRows };
  }

  async history(id: number) {
    if (!(await this.clients.findOne({ where: { id }, select: ["id"] })))
      throw new NotFoundException("Client inexistent.");
    return this.dataSource.query(
      `SELECT b.id,DATE_FORMAT(b.start,'%Y-%m-%d') AS start,DATE_FORMAT(b.finish,'%Y-%m-%d') AS finish,b.status,b.total/100.0 AS amount,b.currency,c.kind,c.name,c.make,c.model,c.plate,
        r.creator_email AS creatorEmail, DATE_FORMAT(r.created_utc,'%Y-%m-%dT%H:%i:%sZ') AS createdAt
       FROM booking_records r JOIN bookings b ON b.id=r.booking_id JOIN cars c ON c.id=b.vehicle
       WHERE r.client_id=? ORDER BY b.start DESC,b.id DESC`,
      [id],
    );
  }

  async create(body: CreateClientDto, actorInfo: Actor) {
    return this.save(body, actorInfo);
  }

  async update(id: number, body: UpdateClientDto, actorInfo: Actor) {
    return this.save(body, actorInfo, id);
  }

  private async save(body: ClientBody, actorInfo: Actor, id?: number) {
    const profile = body.kind === undefined ? null : parseProfile(body);
    const name = profile?.name ?? field(body.name, "Nume client", 254);
    const email = optional(body.email, "E-mail", 254)?.toLowerCase() ?? null;
    const phone = optional(body.phone, "Telefon", 40);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw new BadRequestException("E-mail invalid.");
    try {
      const result = await this.dataSource.transaction(async (manager) => {
        let clientId: number;
        if (id !== undefined) {
          const existing = await manager.findOne(RentalClient, {
            where: { id },
            lock: { mode: "pessimistic_write" },
          });
          if (!existing) throw new NotFoundException("Client inexistent.");
          await manager.update(RentalClient, { id }, { name, email, phone });
          clientId = id;
        } else {
          const inserted = await manager.insert(RentalClient, {
            name,
            email,
            phone,
          });
          clientId = Number(inserted.identifiers[0].id);
        }
        if (profile) {
          const hasProfile = await manager.findOne(ClientProfile, {
            where: { clientId },
          });
          const [
            kind,
            surname,
            givenName,
            company,
            identifier,
            city,
            county,
            street,
          ] = profile.values;
          const profileData = {
            clientId,
            kind,
            surname,
            givenName,
            company,
            identifier,
            city,
            county,
            street,
          };
          if (hasProfile) await manager.update(ClientProfile, { clientId }, profileData);
          else await manager.insert(ClientProfile, profileData);
        }
        return { id: clientId };
      });
      await this.logAudit(
        actorInfo,
        id !== undefined ? "client.update" : "client.create",
        result.id,
        { name, email, phone, kind: profile?.values[0] ?? null },
      );
      return result;
    } catch (error) {
      duplicate(error, "CNP-ul sau CUI-ul este deja asociat altui client.");
    }
  }

  async addBank(id: number, body: AddBankDto, actorInfo: Actor) {
    const iban = parseIban(body.iban);
    const currency = field(body.currency, "Monedă", 3).toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency))
      throw new BadRequestException("Moneda trebuie indicată cu trei litere.");
    if (!(await this.clients.findOne({ where: { id }, select: ["id"] })))
      throw new NotFoundException("Client inexistent.");
    try {
      const bank = optional(body.bank, "Bancă", 120);
      const saved = await this.banks.insert({
        clientId: id,
        bank,
        iban,
        currency,
      });
      await this.logAudit(actorInfo, "client.bank_add", id, {
        bank,
        iban,
        currency,
      });
      return { id: Number(saved.identifiers[0].id) };
    } catch (error) {
      duplicate(error, "Acest IBAN există deja în fișa clientului.");
    }
  }
}