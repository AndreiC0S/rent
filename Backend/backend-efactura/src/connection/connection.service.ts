import { BadGatewayException, BadRequestException, HttpException, Injectable, Logger } from "@nestjs/common";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import { DataSource, MoreThan, Repository } from "typeorm";
import * as anaf from "../anaf/anaf-oauth";
import type { Actor } from "../common/actor";
import { decrypt, encrypt } from "../common/crypto";
import type { UpdateSettingsDto } from "./connection.dto";
import { EfacturaConnection } from "./connection.entity";

const ROW_ID = 1;
/** Cât timp așteptăm întoarcerea de la ANAF după „Conectează la ANAF”. */
const PENDING_TTL_MS = 10 * 60_000;
/** Access token-ul se reînnoiește cu o zi înainte să expire. */
const REFRESH_MARGIN_MS = 86_400_000;

const normalizeCif = (value: string) => value.trim().replace(/^RO/i, "");

export type CallbackOutcome = { redirect: string | null; message: string };

@Injectable()
export class ConnectionService {
  private readonly logger = new Logger(ConnectionService.name);
  /** Un singur refresh în curs; cererile simultane îl așteaptă pe același. */
  private refreshing: Promise<string> | null = null;

  constructor(
    @InjectRepository(EfacturaConnection)
    private readonly repo: Repository<EfacturaConnection>,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  // ——— Citire și setări ———

  private async row() {
    return (
      (await this.repo.findOneBy({ id: ROW_ID })) ?? this.repo.create({ id: ROW_ID, environment: "test" })
    );
  }

  private isConnected(row: EfacturaConnection) {
    return !!row.accessTokenEnc && !!row.refreshExpiresAt && row.refreshExpiresAt.getTime() > Date.now();
  }

  /** CUI-ul din „Date firmă” (tabela backend-company), folosit când nu e setat un CIF explicit. */
  private async companyCui(): Promise<string | null> {
    try {
      const rows = (await this.dataSource.query("SELECT cui FROM company_settings WHERE id = 1")) as {
        cui: string | null;
      }[];
      return rows[0]?.cui || null;
    } catch {
      return null;
    }
  }

  /** Jurnalul de audit e al backend-users; scriem în tabela comună, ca restul serviciilor. */
  private async audit(by: { id: number | null; email: string | null }, action: string, details: object) {
    try {
      await this.dataSource.query(
        `INSERT INTO audit_log(actor_id, actor_email, action, entity_type, entity_id, details, created_at)
         VALUES (?, ?, ?, 'efactura', '1', ?, UTC_TIMESTAMP(3))`,
        [by.id, by.email, action, JSON.stringify(details)],
      );
    } catch {
      /* tabela audit_log lipsește — nu blocăm operațiunea */
    }
  }

  private async present(row: EfacturaConnection) {
    const companyCui = await this.companyCui();
    return {
      environment: row.environment,
      clientId: row.clientId,
      hasClientSecret: !!row.clientSecretEnc,
      redirectUri: row.redirectUri,
      cif: row.cif,
      companyCui,
      effectiveCif: row.cif || companyCui,
      connected: this.isConnected(row),
      tokenExpiresAt: row.tokenExpiresAt,
      refreshExpiresAt: row.refreshExpiresAt,
      connectedAt: row.connectedAt,
      connectedBy: row.connectedBy,
      lastSyncAt: row.lastSyncAt ?? null,
      updatedAt: row.updatedAt ?? null,
    };
  }

  async getSettings() {
    return this.present(await this.row());
  }

  async updateSettings(dto: UpdateSettingsDto, by: Actor) {
    const row = await this.row();
    const changes: Record<string, unknown> = {};
    if (dto.environment !== undefined && dto.environment !== row.environment) {
      row.environment = dto.environment;
      changes.environment = dto.environment;
    }
    if (dto.clientId !== undefined) {
      const clientId = dto.clientId.trim() || null;
      if (clientId !== row.clientId) {
        row.clientId = clientId;
        changes.clientId = clientId;
        // Token-urile sunt emise pentru o anumită aplicație (Client ID); cu alta nu mai sunt valabile.
        this.clearTokens(row);
      }
    }
    if (dto.clientSecret?.trim()) {
      row.clientSecretEnc = encrypt(dto.clientSecret.trim());
      changes.clientSecret = "(modificat)";
    }
    if (dto.redirectUri !== undefined) {
      const redirectUri = dto.redirectUri.trim() || null;
      if (redirectUri !== row.redirectUri) {
        row.redirectUri = redirectUri;
        changes.redirectUri = redirectUri;
      }
    }
    if (dto.cif !== undefined) {
      const cif = normalizeCif(dto.cif) || null;
      if (cif !== row.cif) {
        row.cif = cif;
        changes.cif = cif;
      }
    }
    row.updatedBy = by.id;
    const saved = await this.repo.save(row);
    if (Object.keys(changes).length) await this.audit(by, "efactura.settings", changes);
    return this.present(saved);
  }

  private client(row: EfacturaConnection): anaf.AnafClient {
    const clientSecret = decrypt(row.clientSecretEnc);
    if (!row.clientId || !clientSecret)
      throw new BadRequestException("Completează Client ID și Client Secret din aplicația înregistrată la ANAF.");
    return { clientId: row.clientId, clientSecret };
  }

  private redirectUri(row: EfacturaConnection) {
    if (!row.redirectUri)
      throw new BadRequestException("Completează Redirect URI, identic cu Callback URL-ul înregistrat la ANAF.");
    return row.redirectUri;
  }

  private clearTokens(row: EfacturaConnection) {
    row.accessTokenEnc = null;
    row.refreshTokenEnc = null;
    row.tokenExpiresAt = null;
    row.refreshExpiresAt = null;
    row.connectedAt = null;
    row.connectedBy = null;
  }

  private storeTokens(row: EfacturaConnection, tokens: anaf.AnafTokens) {
    row.accessTokenEnc = encrypt(tokens.accessToken);
    row.refreshTokenEnc = encrypt(tokens.refreshToken);
    row.tokenExpiresAt = tokens.accessExpiresAt;
    if (tokens.refreshExpiresAt) row.refreshExpiresAt = tokens.refreshExpiresAt;
    else if (!row.refreshExpiresAt)
      row.refreshExpiresAt = new Date(Date.now() + anaf.REFRESH_TOKEN_DAYS * 86_400_000);
  }

  private toHttp(e: unknown) {
    if (e instanceof HttpException) return e;
    if (e instanceof anaf.AnafError) return new BadGatewayException(e.message);
    this.logger.error(e);
    return new BadGatewayException("Comunicarea cu ANAF a eșuat.");
  }

  // ——— Conectarea OAuth ———

  /** Pasul 1: pornește conectarea și întoarce adresa ANAF la care e trimis browserul. */
  async startAuthorization(by: Actor, returnOrigin: string) {
    const row = await this.row();
    const { clientId } = this.client(row);
    const redirectUri = this.redirectUri(row);
    row.oauthPendingUntil = new Date(Date.now() + PENDING_TTL_MS);
    row.oauthPendingById = by.id;
    row.oauthPendingBy = by.email;
    row.oauthReturnOrigin = returnOrigin.replace(/\/+$/, "");
    row.updatedBy = by.id;
    await this.repo.save(row);
    return { url: anaf.authorizeUrl(clientId, redirectUri) };
  }

  /**
   * Pasul 2: ANAF a trimis browserul la Redirect URI cu `code` sau cu `error`.
   * Codul expiră în 60 de secunde, așa că îl schimbăm imediat, apoi întoarcem browserul în aplicație.
   */
  async handleCallback(query: Record<string, unknown>): Promise<CallbackOutcome> {
    const param = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : "");
    const code = param("code");
    const error = param("error");
    const errorDescription = param("error_description");
    this.logger.log(
      `Callback ANAF: ${JSON.stringify({
        error: error || undefined,
        error_description: errorDescription || undefined,
        error_uri: param("error_uri") || undefined,
        hasCode: !!code,
        otherParams: Object.keys(query).filter((k) => !["code", "error", "error_description", "error_uri"].includes(k)),
      })}`,
    );

    const row = await this.row();
    const back = (params: Record<string, string>, message: string): CallbackOutcome => ({
      redirect: row.oauthReturnOrigin
        ? `${row.oauthReturnOrigin}/?${new URLSearchParams({ tab: "firma", ...params })}`
        : null,
      message,
    });
    const fail = (errorCode: string, message: string) => {
      this.logger.warn(`Conectare ANAF eșuată: ${errorCode} — ${message}`);
      return back({ anaf: "error", anaf_error: errorCode, anaf_message: message.slice(0, 500) }, message);
    };

    // Consumăm atomic conectarea în așteptare: un callback e acceptat o singură dată, doar dacă
    // a fost pornit din aplicație în ultimele 10 minute.
    const claimed = await this.repo.update(
      { id: ROW_ID, oauthPendingUntil: MoreThan(new Date()) },
      { oauthPendingUntil: null },
    );
    if (!claimed.affected) {
      // Nu folosim codul, dar raportăm ce a răspuns ANAF (doar codul erorii, nu textul din URL).
      if (error) {
        const errorCode = error.replace(/[^a-z_]/gi, "").slice(0, 40) || "error";
        return fail(errorCode, `ANAF a răspuns „${errorCode}”, dar conectarea nu mai era în așteptare.`);
      }
      return fail(
        "no_pending_request",
        "Conectarea a expirat sau nu a fost pornită din aplicație. Apasă din nou „Conectează la ANAF”.",
      );
    }

    if (error) return fail(error, errorDescription || error);
    if (!code) return fail("missing_code", "ANAF nu a trimis codul de autorizare.");

    try {
      this.storeTokens(row, await anaf.exchangeCode(this.client(row), code, this.redirectUri(row)));
    } catch (e) {
      if (!(e instanceof anaf.AnafError) && !(e instanceof HttpException)) this.logger.error(e);
      const errorCode = e instanceof anaf.AnafError ? e.code || "token_error" : "token_error";
      return fail(errorCode, e instanceof Error ? e.message : "Schimbul codului pe token a eșuat.");
    }
    row.oauthPendingUntil = null;
    row.connectedAt = new Date();
    row.connectedBy = row.oauthPendingBy;
    row.updatedBy = row.oauthPendingById;
    await this.repo.save(row);
    await this.audit({ id: row.oauthPendingById, email: row.oauthPendingBy }, "efactura.connect", {
      method: "oauth",
    });
    this.logger.log(`Conectat la ANAF de ${row.oauthPendingBy ?? "?"}.`);
    return back({ anaf: "connected" }, "Conectarea la ANAF a reușit.");
  }

  /** Conectare cu un refresh token deja emis de ANAF pentru aceeași aplicație (de ex. din POSTMAN). */
  async importRefreshToken(refreshToken: string, by: Actor) {
    const row = await this.row();
    try {
      this.storeTokens(row, await anaf.refreshTokens(this.client(row), refreshToken.trim()));
    } catch (e) {
      throw this.toHttp(e);
    }
    row.connectedAt = new Date();
    row.connectedBy = by.email;
    row.updatedBy = by.id;
    const saved = await this.repo.save(row);
    await this.audit(by, "efactura.connect", { method: "refresh_token" });
    return this.present(saved);
  }

  /** Verificare fără certificat a Client ID-ului și a Redirect URI-ului. */
  async checkConfig() {
    const row = await this.row();
    const { clientId } = this.client(row);
    let result;
    try {
      result = await anaf.probeAuthorize(clientId, this.redirectUri(row));
    } catch (e) {
      throw this.toHttp(e);
    }
    if (result.ok)
      return {
        ok: true,
        message:
          "ANAF recunoaște Client ID-ul și Redirect URI-ul. La conectare se cere certificatul digital calificat, " +
          "înregistrat în SPV cu drept de persoană juridică (reprezentant legal, desemnat sau împuternicit).",
      };
    const hints: Record<string, string> = {
      invalid_client: "Client ID-ul nu există la ANAF. Copiază-l din nou din Profil OAuth.",
      invalid_request: "Redirect URI-ul nu corespunde cu Callback URL-ul înregistrat la ANAF (trebuie identic).",
    };
    return {
      ok: false,
      message: `${hints[result.error] ?? "ANAF a respins configurarea."} (ANAF: ${result.description})`,
    };
  }

  async disconnect(by: Actor) {
    const row = await this.row();
    this.clearTokens(row);
    row.oauthPendingUntil = null;
    row.updatedBy = by.id;
    const saved = await this.repo.save(row);
    await this.audit(by, "efactura.disconnect", {});
    return this.present(saved);
  }

  // ——— Token-ul de acces ———

  /** Access token valid; îl reînnoiește automat cu refresh token-ul când e aproape de expirare. */
  async accessToken(force = false): Promise<string> {
    const row = await this.row();
    const access = decrypt(row.accessTokenEnc);
    if (!access || !this.isConnected(row))
      throw new BadRequestException("Aplicația nu este conectată la ANAF. Apasă „Conectează la ANAF”.");
    const fresh = !!row.tokenExpiresAt && row.tokenExpiresAt.getTime() - Date.now() > REFRESH_MARGIN_MS;
    if (fresh && !force) return access;
    this.refreshing ??= this.refresh(row).finally(() => {
      this.refreshing = null;
    });
    return this.refreshing;
  }

  private async refresh(row: EfacturaConnection): Promise<string> {
    const refreshToken = decrypt(row.refreshTokenEnc);
    if (!refreshToken) throw new BadRequestException("Conexiunea ANAF a expirat. Conectează-te din nou.");
    let tokens: anaf.AnafTokens;
    try {
      tokens = await anaf.refreshTokens(this.client(row), refreshToken);
    } catch (e) {
      throw this.toHttp(e);
    }
    this.storeTokens(row, tokens);
    await this.repo.save(row);
    this.logger.log("Token ANAF reînnoit.");
    return tokens.accessToken;
  }

  // ——— Pentru preluarea facturilor ———

  /** Mediul curent și CIF-ul interogat (cel explicit sau CUI-ul din Companie), fără prefixul RO. */
  async syncTarget() {
    const row = await this.row();
    const cif = (row.cif || (await this.companyCui()) || "").trim().replace(/^RO/i, "");
    return { environment: row.environment, cif: cif || null };
  }

  async markSynced(at = new Date()) {
    await this.repo.update({ id: ROW_ID }, { lastSyncAt: at });
  }

  /** Convertește erorile ANAF în răspunsuri HTTP (502 cu mesajul ANAF). */
  httpError(e: unknown) {
    return this.toHttp(e);
  }

  /** Testează token-ul la serviciul ANAF TestOauth și arată seria certificatului pentru care e emis. */
  async testConnection() {
    let result;
    try {
      result = await anaf.testOauth(await this.accessToken());
    } catch (e) {
      throw this.toHttp(e);
    }
    const serial = result.serialCertificate ? ` Seria certificatului: ${result.serialCertificate}.` : "";
    if (result.ok)
      return {
        ok: true,
        serialCertificate: result.serialCertificate,
        message: `Token-ul ANAF funcționează (${result.greeting}).${serial}`,
      };
    return {
      ok: false,
      serialCertificate: result.serialCertificate,
      message: `ANAF a respins token-ul la TestOauth (HTTP ${result.status}). Reconectează aplicația.`,
    };
  }
}
