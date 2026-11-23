import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { CompanyLookupCache } from "./entities/company-lookup-cache.entity";

const ANAF_URL =
  "https://webservicesp.anaf.ro/api/PlatitorTvaRest/v9/tva";
const MIN_REQUEST_INTERVAL_MS = 1000;

type AnafCompany = {
  date_generale?: Record<string, unknown>;
  adresa_sediu_social?: Record<string, unknown>;
  adresa_domiciliu_fiscal?: Record<string, unknown>;
  inregistrare_scop_Tva?: Record<string, unknown>;
  inregistrare_RTVAI?: Record<string, unknown>;
  stare_inactiv?: Record<string, unknown>;
};
type AnafResponse = { cod?: unknown; message?: unknown; found?: AnafCompany[] };

export type CompanyLookupResult = {
  cui: string;
  companyName: string;
  tradeRegistration: string;
  street: string;
  city: string;
  county: string;
  postalCode: string;
  country: string;
  phone: string;
  caen: string;
  registrationStatus: string;
  isVatRegistered: boolean | null;
  isVatOnCollection: boolean | null;
  isInactive: boolean | null;
  isRegisteredInRoEFactura: boolean | null;
  source: "ANAF";
  queriedAt: string;
};

const text = (value: unknown, fallback = "") =>
  value == null ? fallback : String(value).trim();
const bool = (value: unknown): boolean | null =>
  value === true || value === false
    ? value
    : typeof value === "string" && value.toLowerCase() === "true"
      ? true
      : typeof value === "string" && value.toLowerCase() === "false"
        ? false
        : null;
const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bucharest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const sleep = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

function normalizeCui(raw: unknown) {
  const cui = text(raw).replace(/^RO/i, "").replace(/\s+/g, "");
  if (/^\d{13}$/.test(cui))
    throw new BadRequestException(
      "CNP-urile nu pot fi interogate la ANAF. Introdu un CUI.",
    );
  if (!/^\d{2,10}$/.test(cui))
    throw new BadRequestException(
      "CUI invalid. Introdu 2-10 cifre, cu sau fără prefix RO.",
    );
  return cui.replace(/^0+(?=\d)/, "");
}

function normalizeCompany(
  item: AnafCompany,
  cui: string,
  queriedAt: string,
): CompanyLookupResult {
  const general = item.date_generale || {},
    social = item.adresa_sediu_social || {},
    fiscal = item.adresa_domiciliu_fiscal || {};
  const street =
    [
      text(social.sdenumire_Strada),
      text(social.snumar_Strada),
      text(social.sdetalii_Adresa),
    ]
      .filter(Boolean)
      .join(", ") || text(general.adresa);
  return {
    cui: text(general.cui, cui).replace(/^RO/i, ""),
    companyName: text(general.denumire),
    tradeRegistration: text(general.nrRegCom),
    street,
    city: text(social.sdenumire_Localitate),
    county:
      text(social.sdenumire_Judet) || text(fiscal.ddenumire_Judet),
    postalCode: text(social.scod_Postal) || text(general.codPostal),
    country:
      text(social.stara) || text(fiscal.dtara, "România") || "România",
    phone: text(general.telefon),
    caen: text(general.cod_CAEN),
    registrationStatus: text(general.stare_inregistrare),
    isVatRegistered: bool(item.inregistrare_scop_Tva?.scpTVA),
    isVatOnCollection: bool(item.inregistrare_RTVAI?.statusTvaIncasare),
    isInactive: bool(item.stare_inactiv?.statusInactivi),
    isRegisteredInRoEFactura: bool(general.statusRO_e_Factura),
    source: "ANAF",
    queriedAt,
  };
}

@Injectable()
export class CompanyLookupService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(CompanyLookupCache)
    private readonly cache: Repository<CompanyLookupCache>,
  ) {}

  private async acquireAnafSlot() {
    const runner = this.dataSource.createQueryRunner();
    await runner.connect();
    let locked = false;
    try {
      const lock = (await runner.query(
        "SELECT GET_LOCK('rent_anaf_lookup', 20) AS acquired",
      )) as { acquired: number | string }[];
      locked = Number(lock[0]?.acquired) === 1;
      const state = (await runner.query(
        "SELECT last_request_at AS lastRequestAt FROM anaf_rate_limit WHERE id=1",
      )) as { lastRequestAt: Date | string | null }[];
      const last = state[0]?.lastRequestAt
        ? new Date(state[0].lastRequestAt).getTime()
        : 0;
      const remaining = MIN_REQUEST_INTERVAL_MS - (Date.now() - last);
      if (remaining > 0) await sleep(remaining);
      await runner.query(
        "UPDATE anaf_rate_limit SET last_request_at = NOW(3) WHERE id = 1",
      );
    } finally {
      if (locked)
        await runner.query(
          "SELECT RELEASE_LOCK('rent_anaf_lookup') AS released",
        );
      await runner.release();
    }
  }

  async lookup(rawCui: unknown): Promise<CompanyLookupResult> {
    const cui = normalizeCui(rawCui);
    const queriedAt = today();
    const cached = await this.cache
      .createQueryBuilder("c")
      .where(
        "c.cui = :cui AND c.query_date = :queryDate AND c.expires_at > NOW(3)",
        { cui, queryDate: queriedAt },
      )
      .getOne();
    if (cached) {
      try {
        return JSON.parse(cached.payload) as CompanyLookupResult;
      } catch {
        /* cache invalid, refresh */
      }
    }
    await this.acquireAnafSlot();
    let response: Response;
    try {
      response = await fetch(ANAF_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify([{ cui: Number(cui), data: queriedAt }]),
        signal: AbortSignal.timeout(15000),
      });
    } catch (error) {
      if (
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError")
      )
        throw new GatewayTimeoutException(
          "Interogarea ANAF a expirat. Încearcă din nou.",
        );
      throw new BadGatewayException(
        "Serviciul ANAF nu este disponibil momentan.",
      );
    }
    if (!response.ok)
      throw new BadGatewayException(
        `Serviciul ANAF a răspuns cu HTTP ${response.status}.`,
      );
    let data: AnafResponse;
    try {
      data = (await response.json()) as AnafResponse;
    } catch {
      throw new BadGatewayException("Răspuns ANAF invalid.");
    }
    const responseCode = Number(data.cod);
    if (!Number.isNaN(responseCode) && responseCode !== 200)
      throw new BadGatewayException(
        text(data.message, `ANAF a răspuns cu codul ${responseCode}.`),
      );
    const found = Array.isArray(data.found)
      ? data.found.find(
          (item) =>
            text(item.date_generale?.cui)
              .replace(/^RO/i, "")
              .replace(/^0+(?=\d)/, "") === cui,
        )
      : undefined;
    if (!found)
      throw new NotFoundException(
        `Firma cu CUI ${cui} nu a fost găsită la ANAF.`,
      );
    const result = normalizeCompany(found, cui, queriedAt);
    await this.dataSource.query(
      `INSERT INTO company_lookup_cache(cui,query_date,payload,expires_at) VALUES(?,?,?,DATE_ADD(NOW(3),INTERVAL 24 HOUR))
       ON DUPLICATE KEY UPDATE query_date=VALUES(query_date),payload=VALUES(payload),expires_at=VALUES(expires_at)`,
      [cui, queriedAt, JSON.stringify(result)],
    );
    return result;
  }
}